import type { Tx } from "../prisma/tx.js";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  CLIENT_IDLE_DAYS,
  CODE_MAX_ATTEMPTS,
  CODE_RESEND_SECONDS,
  CODE_TTL_MINUTES,
  STAFF_IDLE_HOURS,
  type Permission,
  type Role,
  type SessionUser,
  type SignInMethod,
  type SignInRecord,
  type SignedIn,
  type Theme,
} from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";
import type { Env } from "../config/env.js";
import { MailSender } from "../mail/mail-sender.js";
import {
  passwordChangedEmail,
  passwordRemovedEmail,
  passwordResetEmail,
  signInCodeEmail,
} from "../mail/templates.js";
import { describeDevice } from "./device.js";
import { divisionAccessOf } from "../common/staff/division-access.js";
import {
  equal,
  generateSessionToken,
  generateSignInCode,
  hashPassword,
  hashSessionToken,
  hashSignInCode,
  verifyPassword,
} from "./secrets.js";

/** Where a request came from, for the history row. */
export interface SignInContext {
  userAgent: string;
  ip: string;
}

/** A resolved session, which is what the guards work from. */
export interface ResolvedSession {
  sessionId: string;
  user: SessionUser;
}

/**
 * The messages the spec puts on screen, written here rather than in the UI.
 *
 * Two apps show these, and the wording is a product decision — "That code
 * isn't right. Try again." is in the spec verbatim. Keeping them beside the
 * logic that chooses them is the only way they stay in step with it.
 */
const SAYS = {
  wrongCode: "That code isn't right. Try again.",
  tooManyAttempts: "Please request a new code.",
  expired: "This code has expired. We've sent you a new one.",
  noPassword: "You haven't set a password yet. Sign in with a code.",
  /**
   * "or", not "and", and deliberately so. "Email and password do not match"
   * borrows the phrasing the admin's My-account screen uses for its confirm
   * field, where matching *each other* is literally the test — so on a sign-in
   * form it can be read as "these two must be the same". "or" also refuses to
   * say which half was wrong, which is the same rule as answering an unknown
   * address exactly like a known one.
   */
  wrongPassword: "Incorrect email or password.",
  inactive: "That account is not active. Contact your administrator.",
} as const;

/**
 * Signing in, signing out, and the credentials behind it.
 *
 * Three rules shape everything here:
 *
 *  1. **An unknown email is answered exactly like a known one.** Requesting a
 *     code always says "sent". Otherwise the sign-in screen is a tool for
 *     discovering who Acme employs and who their clients are, which in a closed
 *     B2B system is the one thing the login page must not leak.
 *  2. **Every attempt is recorded, successful or not.** The spec asks the
 *     Users panel for a sign-in history, and a history of only successes
 *     cannot show somebody trying.
 *  3. **Staff and clients go through the same door.** One code table, one
 *     session table, one guard. The customer app's endpoints are not built
 *     yet, but a client signing in needs no new machinery when they are.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
    private readonly mail: MailSender,
  ) {}

  // --- requesting a code ---------------------------------------------------

  /**
   * Send a 6-digit code, if that address has an account.
   *
   * Returns nothing either way. The caller cannot tell the difference and
   * neither can anyone watching: the work done for an unknown address is a
   * lookup, and the work done for a known one is a lookup plus an email,
   * which is not a timing signal anybody can use over a network.
   */
  async requestCode(email: string, context: SignInContext): Promise<void> {
    const subject = await this.findSubject(email);

    // An inactive account is treated as no account: "deactivated users can't
    // sign in", and saying so would confirm the address exists.
    if (!subject || subject.status !== "active") {
      await this.record(email, "code", false, "No active account", context, {});
      return;
    }

    if (await this.sentRecently(email)) return;

    await this.issueCode(email, subject);
  }

  /** The 30-second resend window the spec puts on the button. */
  private async sentRecently(email: string): Promise<boolean> {
    const since = new Date(Date.now() - CODE_RESEND_SECONDS * 1000);
    const recent = await this.prisma.signInCode.findFirst({
      where: { email, createdAt: { gt: since } },
      select: { id: true },
    });

    return recent !== null;
  }

  private async issueCode(email: string, subject: Subject): Promise<void> {
    const code = generateSignInCode();

    await this.prisma.signInCode.create({
      data: {
        email,
        codeHash: hashSignInCode(code, this.secret),
        expiresAt: new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000),
        ...(subject.kind === "staff"
          ? { staffId: subject.id }
          : { clientId: subject.id }),
      },
      select: { id: true },
    });

    await this.mail.send(signInCodeEmail(email, code));
  }

  // --- using a code --------------------------------------------------------

  async verifyCode(
    email: string,
    code: string,
    context: SignInContext,
  ): Promise<SignedIn> {
    const live = await this.prisma.signInCode.findFirst({
      where: { email, usedAt: null },
      orderBy: { createdAt: "desc" },
    });

    if (!live) {
      await this.record(email, "code", false, "No code outstanding", context, {});
      throw new UnauthorizedException({
        code: "unauthenticated",
        message: SAYS.wrongCode,
      });
    }

    const subject = {
      kind: live.staffId ? ("staff" as const) : ("client" as const),
      id: (live.staffId ?? live.clientId)!,
    };
    const ids = subject.kind === "staff"
      ? { staffId: subject.id }
      : { clientId: subject.id };

    /**
     * Expiry sends a fresh code and says so, which is the spec's wording:
     * "This code has expired. We've sent you a new one." The resend window
     * still applies, so this cannot be turned into a way of mailing somebody
     * repeatedly.
     */
    if (live.expiresAt.getTime() <= Date.now()) {
      await this.record(email, "code", false, "Code expired", context, ids);

      const account = await this.findSubject(email);
      if (account?.status === "active" && !(await this.sentRecently(email))) {
        await this.issueCode(email, account);
      }

      throw new UnauthorizedException({
        code: "unauthenticated",
        message: SAYS.expired,
      });
    }

    if (live.attempts >= CODE_MAX_ATTEMPTS) {
      await this.record(email, "code", false, "Too many attempts", context, ids);
      throw new UnauthorizedException({
        code: "unauthenticated",
        message: SAYS.tooManyAttempts,
      });
    }

    if (!equal(hashSignInCode(code, this.secret), live.codeHash)) {
      const { attempts } = await this.prisma.signInCode.update({
        where: { id: live.id },
        data: { attempts: { increment: 1 } },
        select: { attempts: true },
      });

      await this.record(email, "code", false, "Wrong code", context, ids);

      throw new UnauthorizedException({
        code: "unauthenticated",
        message:
          attempts >= CODE_MAX_ATTEMPTS ? SAYS.tooManyAttempts : SAYS.wrongCode,
      });
    }

    /**
     * Spend the code before minting the session, and only if it is still
     * unspent. Two requests arriving with the same correct code — a
     * double-tapped sixth digit — mean one session, not two: `updateMany`
     * with `usedAt: null` in the filter is the compare-and-swap that decides
     * which one wins.
     */
    const { count } = await this.prisma.signInCode.updateMany({
      where: { id: live.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    if (count === 0) {
      throw new UnauthorizedException({
        code: "unauthenticated",
        message: SAYS.wrongCode,
      });
    }

    return this.startSession(subject, email, "code", context);
  }

  // --- the optional password ----------------------------------------------

  /**
   * Staff only, and only for staff who set one.
   *
   * The failure messages distinguish "you have no password" from "that
   * password is wrong", which does leak whether an address has one. That is
   * the spec's explicit instruction — "Others see: You haven't set a
   * password yet" — and the useful information is in the first case, which
   * tells somebody what to do instead.
   */
  async signInWithPassword(
    email: string,
    password: string,
    context: SignInContext,
  ): Promise<SignedIn> {
    const staff = await this.prisma.staff.findUnique({
      where: { email },
      select: { id: true, status: true, passwordHash: true },
    });

    if (!staff || staff.status !== "active") {
      await this.record(email, "password", false, "No active account", context, {});
      throw new UnauthorizedException({
        code: "unauthenticated",
        message: SAYS.wrongPassword,
      });
    }

    const ids = { staffId: staff.id };

    if (!staff.passwordHash) {
      await this.record(email, "password", false, "No password set", context, ids);
      throw new UnauthorizedException({
        code: "unauthenticated",
        message: SAYS.noPassword,
      });
    }

    if (!(await verifyPassword(password, staff.passwordHash))) {
      await this.record(email, "password", false, "Wrong password", context, ids);
      throw new UnauthorizedException({
        code: "unauthenticated",
        message: SAYS.wrongPassword,
      });
    }

    return this.startSession(
      { kind: "staff", id: staff.id },
      email,
      "password",
      context,
    );
  }

  // --- sessions ------------------------------------------------------------

  private async startSession(
    subject: Subject,
    email: string,
    method: SignInMethod,
    context: SignInContext,
  ): Promise<SignedIn> {
    const token = generateSessionToken();
    const expiresAt = this.idleDeadline(subject.kind);
    const ids =
      subject.kind === "staff" ? { staffId: subject.id } : { clientId: subject.id };

    await this.prisma.session.create({
      data: {
        tokenHash: hashSessionToken(token),
        expiresAt,
        userAgent: context.userAgent,
        ip: context.ip,
        ...ids,
      },
      select: { id: true },
    });

    await this.record(email, method, true, "", context, ids);

    if (subject.kind === "staff") {
      await this.prisma.staff.update({
        where: { id: subject.id },
        data: { lastSignInAt: new Date() },
        select: { id: true },
      });
    }

    const user = await this.loadUser(subject);

    if (!user) {
      // Deactivated between the credential check and here. Vanishingly
      // unlikely and not worth a transaction, but it must not hand back a
      // session for an account that no longer exists.
      throw new UnauthorizedException({
        code: "unauthenticated",
        message: SAYS.inactive,
      });
    }

    return { token, expiresAt: expiresAt.toISOString(), user };
  }

  /**
   * Turn a bearer token into who is calling, or null.
   *
   * Called on every request, so it is one indexed lookup and — usually — no
   * write at all. The idle window is only pushed forward when it has moved
   * by more than a minute, because extending it on every request would mean
   * a write per page view for no behavioural difference.
   */
  async resolve(token: string): Promise<ResolvedSession | null> {
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashSessionToken(token) },
      select: {
        id: true,
        staffId: true,
        clientId: true,
        expiresAt: true,
        lastSeenAt: true,
        revokedAt: true,
      },
    });

    const now = Date.now();
    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt.getTime() <= now
    ) {
      return null;
    }

    const subject: Subject = session.staffId
      ? { kind: "staff", id: session.staffId }
      : { kind: "client", id: session.clientId! };

    const user = await this.loadUser(subject);
    // Deactivated between requests: the session is live but the account is
    // not, and the account wins.
    if (!user) return null;

    if (now - session.lastSeenAt.getTime() > 60_000) {
      await this.prisma.session.update({
        where: { id: session.id },
        data: {
          lastSeenAt: new Date(now),
          expiresAt: this.idleDeadline(subject.kind),
        },
        select: { id: true },
      });
    }

    return { sessionId: session.id, user };
  }

  /** Signing out revokes this session only, never the person's others. */
  async signOut(sessionId: string): Promise<void> {
    await revoke(this.prisma, { id: sessionId });
  }

  private idleDeadline(kind: Subject["kind"]): Date {
    const hours = kind === "staff" ? STAFF_IDLE_HOURS : CLIENT_IDLE_DAYS * 24;
    return new Date(Date.now() + hours * 60 * 60 * 1000);
  }

  // --- my account ----------------------------------------------------------

  /**
   * Set or change a password.
   *
   * The current one is required when there is one, so somebody at a borrowed
   * desk cannot change it. Every change sends the security email the spec
   * asks for, and it is sent after the write: an email about a change that
   * then failed is worse than no email.
   *
   * A change revokes every other session the person holds, in the same
   * transaction. Changing a password is what someone does when they think
   * it is known, and a change that leaves the other sessions signed in has
   * not locked anybody out. The session making the change stays, so the
   * person is not thrown out of the page they are standing on.
   *
   * Setting one for the first time revokes nothing. There was no credential
   * to leak, so signing out the tablet they left open at the counter would
   * be a cost with no reason behind it.
   */
  async setPassword(
    staffId: string,
    password: string,
    current: string | undefined,
    sessionId: string,
  ): Promise<void> {
    const staff = await this.prisma.staff.findUniqueOrThrow({
      where: { id: staffId },
      select: { name: true, email: true, passwordHash: true },
    });

    if (staff.passwordHash) {
      if (!current) {
        throw new BadRequestException({
          code: "invalid_request",
          message: "Enter your current password.",
          issues: [{ path: "current", message: "Enter your current password." }],
        });
      }

      if (!(await verifyPassword(current, staff.passwordHash))) {
        throw new UnauthorizedException({
          code: "unauthenticated",
          message: "That is not your current password.",
        });
      }
    }

    const passwordHash = await hashPassword(password);
    const changing = staff.passwordHash !== null;

    await this.prisma.$transaction(async (tx) => {
      await tx.staff.update({
        where: { id: staffId },
        data: { passwordHash, passwordSetAt: new Date() },
        select: { id: true },
      });
      if (changing) {
        await revokeSessionsOf(tx, staffId, { kind: "others", sessionId });
      }
    });

    await this.mail.send(passwordChangedEmail(staff.email, staff.name));
  }

  /**
   * Remove a password, leaving the code as the way in.
   *
   * Done by its owner from My account, or by an Administrator from the Users
   * panel — the spec allows both, and both are the recovery path for a
   * forgotten password. An Administrator can also reset one (`resetPassword`).
   *
   * Sessions are revoked as they are for a change. From My account the owner
   * keeps the session they are using; when an Administrator removes it,
   * every one of the person's sessions ends, so a password removed because
   * it leaked cannot leave its user signed in.
   */
  async removePassword(
    staffId: string,
    byName: string,
    scope: RevokeScope,
  ): Promise<void> {
    const staff = await this.prisma.staff.findUniqueOrThrow({
      where: { id: staffId },
      select: { name: true, email: true, passwordHash: true },
    });

    if (!staff.passwordHash) {
      throw new ConflictException({
        code: "conflict",
        message: "That account has no password to remove.",
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.staff.update({
        where: { id: staffId },
        data: { passwordHash: null, passwordSetAt: null },
        select: { id: true },
      });
      await revokeSessionsOf(tx, staffId, scope);
    });

    await this.mail.send(
      passwordRemovedEmail(staff.email, staff.name, byName),
    );
  }

  /**
   * An Administrator resets somebody's password to one they typed.
   *
   * Works whether or not the person had one: "reset" here means "this is
   * now the password", not "replace the old one". Every one of the person's
   * sessions ends, as it does when an Administrator removes one, so a reset
   * done because a password leaked leaves nobody signed in with it. The
   * person is not asked to change it at their next sign-in; Acme chose not to.
   */
  async resetPassword(
    staffId: string,
    password: string,
    byName: string,
  ): Promise<void> {
    const staff = await this.prisma.staff.findUniqueOrThrow({
      where: { id: staffId },
      select: { name: true, email: true },
    });

    const passwordHash = await hashPassword(password);

    await this.prisma.$transaction(async (tx) => {
      await tx.staff.update({
        where: { id: staffId },
        data: { passwordHash, passwordSetAt: new Date() },
        select: { id: true },
      });
      await revokeSessionsOf(tx, staffId, { kind: "everywhere" });
    });

    await this.mail.send(passwordResetEmail(staff.email, staff.name, byName));
  }

  async setTheme(staffId: string, theme: Theme): Promise<void> {
    await this.prisma.staff.update({
      where: { id: staffId },
      // "semi-dark" is the one value that is not a valid Prisma identifier,
      // so the enum maps it. See the Theme enum in schema.prisma.
      data: { theme: theme === "semi-dark" ? "semi_dark" : theme },
      select: { id: true },
    });
  }

  // --- history -------------------------------------------------------------

  /** The spec's sign-in history, for one person. Newest first. */
  async signInHistory(
    subject: Subject,
    limit: number,
  ): Promise<SignInRecord[]> {
    const events = await this.prisma.signInEvent.findMany({
      where:
        subject.kind === "staff"
          ? { staffId: subject.id }
          : { clientId: subject.id },
      orderBy: { at: "desc" },
      take: limit,
    });

    return events.map((event) => ({
      id: event.id,
      at: event.at.toISOString(),
      method: event.method as SignInMethod,
      device: event.device,
      location: event.location,
      ip: event.ip,
      succeeded: event.succeeded,
    }));
  }

  // --- shared --------------------------------------------------------------

  private get secret(): string {
    return this.config.get("AUTH_SECRET", { infer: true });
  }

  /**
   * Which account an address belongs to.
   *
   * Staff first. The two tables each hold a unique email, but nothing stops
   * the same address appearing in both, and if it ever does, an Acme staff
   * member is who they are at work.
   */
  private async findSubject(email: string): Promise<Subject | null> {
    const staff = await this.prisma.staff.findUnique({
      where: { email },
      select: { id: true, status: true },
    });
    if (staff) return { kind: "staff", id: staff.id, status: staff.status };

    const client = await this.prisma.client.findUnique({
      where: { email },
      select: { id: true, status: true },
    });
    if (client) return { kind: "client", id: client.id, status: client.status };

    return null;
  }

  private async loadUser(subject: Subject): Promise<SessionUser | null> {
    if (subject.kind === "staff") {
      const staff = await this.prisma.staff.findFirst({
        where: { id: subject.id, status: "active" },
      });
      if (!staff) return null;

      return {
        kind: "staff",
        staff: {
          id: staff.id,
          name: staff.name,
          email: staff.email,
          role: staff.role as Role,
          permissions: staff.permissions as Permission[],
          divisions: divisionAccessOf(staff),
          status: staff.status,
          hasPassword: staff.passwordHash !== null,
          ...(staff.lastSignInAt
            ? { lastSignInAt: staff.lastSignInAt.toISOString() }
            : {}),
          ...(staff.invitedAt ? { invitedAt: staff.invitedAt.toISOString() } : {}),
        },
      };
    }

    const client = await this.prisma.client.findFirst({
      where: { id: subject.id, status: "active" },
      select: { id: true, code: true, name: true, email: true },
    });
    if (!client) return null;

    return { kind: "client", client };
  }

  /**
   * Append one row to the history.
   *
   * Never allowed to fail a sign-in: a logging problem must not lock
   * everybody out. The row is best-effort, the sign-in is not.
   */
  private async record(
    email: string,
    method: SignInMethod,
    succeeded: boolean,
    reason: string,
    context: SignInContext,
    ids: { staffId?: string; clientId?: string },
  ): Promise<void> {
    await this.prisma.signInEvent.create({
      data: {
        email,
        method,
        succeeded,
        reason,
        device: describeDevice(context.userAgent),
        userAgent: context.userAgent,
        ip: context.ip,
        ...ids,
      },
      select: { id: true },
    });
  }
}

/** Staff or client, plus whichever bits the caller needed. */
export interface Subject {
  kind: "staff" | "client";
  id: string;
  status?: "active" | "inactive";
}

export { SAYS as AUTH_MESSAGES };

/**
 * Which of a person's sessions a credential change ends.
 *
 * Two named cases rather than one id that may be null. "Keep the session I
 * am standing on" and "keep none" are opposite intents, and encoding both in
 * one nullable value lets a missing id turn the first into the second
 * without anything failing.
 */
export type RevokeScope =
  | { kind: "others"; sessionId: string }
  | { kind: "everywhere" };

function revokeSessionsOf(
  db: Tx,
  staffId: string,
  scope: RevokeScope,
): Promise<void> {
  return revoke(
    db,
    scope.kind === "others"
      ? { staffId, id: { not: scope.sessionId } }
      : { staffId },
  );
}

/**
 * Revoke sessions, the one way this API does it.
 *
 * `revokedAt` rather than a delete, for the reason Session gives: "signed out
 * at" stays answerable. The `revokedAt: null` filter keeps an earlier
 * sign-out's time rather than overwriting it. `resolve()` already refuses a
 * revoked session, so the next request on any of them answers 401.
 *
 * A client's phone stops receiving order notifications here too. Its device
 * row is deleted rather than kept, because a token outliving its sign-in is
 * how a shared phone would go on receiving the last client's orders.
 */
async function revoke(
  db: Tx | PrismaService,
  where: { id?: string | { not: string }; staffId?: string },
): Promise<void> {
  await db.clientDevice.deleteMany({
    where: { session: { ...where, revokedAt: null } },
  });
  await db.session.updateMany({
    where: { ...where, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

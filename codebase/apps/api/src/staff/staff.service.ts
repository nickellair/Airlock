import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  ALWAYS_EVERY_DIVISION,
  DEFAULT_PERMISSIONS,
  type NewStaffInput,
  type Permission,
  type SignInRecord,
  type StaffInput,
  type StaffStatus,
} from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";
import type { Env } from "../config/env.js";
import { MailSender } from "../mail/mail-sender.js";
import { invitationEmail } from "../mail/templates.js";
import { AuthService } from "../auth/auth.service.js";
import type { StaffContext } from "../common/staff/staff-context.js";

/**
 * Staff account writes.
 *
 * Accounts are deactivated, never deleted: `OrderEvent.byStaffId` is
 * `SetNull` with the name frozen beside it, so history still reads
 * "Acknowledged by Sam" — but only because the row is still there to have
 * been nulled out of, rather than cascading.
 */
@Injectable()
export class StaffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
    private readonly mail: MailSender,
    private readonly auth: AuthService,
  ) {}

  /**
   * Create an account and invite them.
   *
   * The spec: "they get an invitation email ('Sign in with this email'). No
   * password is needed." The invitation is sent after the row exists, so a
   * failed create never mails somebody about an account they do not have.
   */
  async create(input: NewStaffInput): Promise<{ id: string }> {
    const staff = await this.prisma.staff.create({
      data: {
        ...input,
        // A new account starts on its role's defaults. It is given no
        // password: the sign-in code is the only way in until they set one.
        permissions: DEFAULT_PERMISSIONS[input.role],
        status: "active",
        invitedAt: new Date(),
      },
      select: { id: true, name: true, email: true },
    });

    await this.mail.send(
      invitationEmail(staff.email, staff.name, this.adminUrl),
    );

    return { id: staff.id };
  }

  /**
   * Send the invitation again.
   *
   * The spec puts a "Resend invitation" button in the Users panel. It
   * carries nothing that signs anyone in — see invitationEmail — so sending
   * it twice is harmless, and `invitedAt` moving is what gives the button
   * visible feedback.
   */
  async invite(staffId: string): Promise<{ id: string; invitedAt: string }> {
    const staff = await this.prisma.staff.findUnique({
      where: { id: staffId },
      select: { id: true, name: true, email: true, status: true },
    });

    if (!staff) {
      throw new NotFoundException({
        code: "not_found",
        message: "No such staff member.",
      });
    }

    if (staff.status !== "active") {
      throw new ConflictException({
        code: "conflict",
        message: "That account is deactivated, so it cannot be signed in to.",
      });
    }

    const invitedAt = new Date();
    await this.prisma.staff.update({
      where: { id: staffId },
      data: { invitedAt },
      select: { id: true },
    });

    await this.mail.send(
      invitationEmail(staff.email, staff.name, this.adminUrl),
    );

    return { id: staff.id, invitedAt: invitedAt.toISOString() };
  }

  /**
   * An Administrator removes somebody's password.
   *
   * The spec's wording: "If set, an Administrator can Remove password (the
   * person then signs in with a code)." With a reset, below, it is how an
   * Administrator helps somebody who has forgotten theirs.
   */
  async removePassword(
    staffId: string,
    acting: StaffContext,
  ): Promise<{ id: string }> {
    // Your own goes through My account, which keeps the session you are
    // using. Through here it would sign you out mid-click, and it is not
    // the act this route exists for: an Administrator acting on somebody
    // else. Refused the way deactivating yourself is.
    if (staffId === acting.staffId) {
      throw new ConflictException({
        code: "conflict",
        message: "Remove your own password from My account.",
      });
    }

    await this.require(staffId);
    await this.auth.removePassword(staffId, acting.name, { kind: "everywhere" });

    return { id: staffId };
  }

  /**
   * An Administrator resets somebody's password to one they typed twice.
   *
   * Acme asked for this (decision log, 26 Nov 2026). Refused on your own for
   * the reason removal is: My account changes yours and keeps the session
   * you are using, where this would sign you out mid-click.
   */
  async resetPassword(
    staffId: string,
    password: string,
    acting: StaffContext,
  ): Promise<{ id: string }> {
    if (staffId === acting.staffId) {
      throw new ConflictException({
        code: "conflict",
        message: "Change your own password from My account.",
      });
    }

    await this.require(staffId);
    await this.auth.resetPassword(staffId, password, acting.name);

    return { id: staffId };
  }

  /** The spec's "Sign-in history" tab on a staff member. */
  async signInHistory(staffId: string, limit: number): Promise<SignInRecord[]> {
    await this.require(staffId);

    return this.auth.signInHistory({ kind: "staff", id: staffId }, limit);
  }

  private get adminUrl(): string {
    return this.config.get("ADMIN_URL", { infer: true });
  }

  /**
   * Edit an account, switches included.
   *
   * Changing the role does not reset the switches. They were set deliberately
   * and silently overwriting them on an unrelated edit is how someone loses
   * access without anyone touching their permissions.
   */
  async update(staffId: string, input: StaffInput): Promise<{ id: string }> {
    await this.require(staffId);

    return this.prisma.staff.update({
      where: { id: staffId },
      data: {
        name: input.name,
        email: input.email,
        role: input.role,
        permissions: input.permissions as Permission[],
        // An Administrator always has every division, so nothing is stored
        // that would quietly apply if their role were later changed.
        ...(ALWAYS_EVERY_DIVISION.has(input.role) || input.divisions === null
          ? { allDivisions: true, divisions: [] }
          : input.divisions === undefined
            ? {}
            : { allDivisions: false, divisions: [...new Set(input.divisions)] }),
      },
      select: { id: true },
    });
  }

  /**
   * Activate or deactivate an account.
   *
   * Nobody may deactivate themselves. The spec says so, the UI hides it, and
   * it is enforced here too — a stale page must not be able to lock the last
   * Administrator out of the panel.
   */
  async setStatus(
    staffId: string,
    status: StaffStatus,
    acting: StaffContext,
  ): Promise<{ id: string; status: StaffStatus }> {
    if (status === "inactive" && staffId === acting.staffId) {
      throw new ConflictException({
        code: "conflict",
        message: "You cannot deactivate your own account.",
      });
    }

    await this.require(staffId);

    const staff = await this.prisma.staff.update({
      where: { id: staffId },
      data: { status },
      select: { id: true, status: true },
    });

    return { id: staff.id, status: staff.status };
  }

  private async require(staffId: string): Promise<void> {
    const staff = await this.prisma.staff.findUnique({
      where: { id: staffId },
      select: { id: true },
    });

    if (!staff) {
      throw new NotFoundException({
        code: "not_found",
        message: "No such staff member.",
      });
    }
  }
}

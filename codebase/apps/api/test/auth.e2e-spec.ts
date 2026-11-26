import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import { CODE_MAX_ATTEMPTS } from "@app/contracts";
import { MailSender, type MailMessage } from "../src/mail/mail-sender.js";
import { prisma } from "./prisma-test-client.js";
import { ACTING, startApp } from "./test-app.js";

/**
 * Authentication, against the real guard.
 *
 * The one suite that does not override it: everything else states that it is
 * not testing authentication, so this has to actually test it — the codes,
 * the lockout, the single use, the session, and the fact that an unknown
 * address is answered exactly like a known one.
 *
 * Codes are read out of a captured mail sender rather than out of the
 * database, which means the test only knows what a person reading their
 * email would know. A test that read `codeHash` and reversed it would pass
 * even if the email were never sent.
 */
describe("authentication", () => {
  let app: INestApplication<App>;
  let http: App;
  const sent: MailMessage[] = [];

  const STAFF = ACTING.email;
  const UNKNOWN = "nobody@example.com";

  /**
   * The seeded credential columns, put back in afterAll.
   *
   * This suite sets passwords, signs people in and deactivates them, all of
   * which write to columns the round-trip test compares against the
   * fixtures. Nulling them afterwards would be tidy and wrong: the seed has
   * the administrator with a password already set, and the suite has to leave the
   * database as it found it, not as it would like it.
   */
  let seededStaff: {
    id: string;
    status: "active" | "inactive";
    passwordHash: string | null;
    passwordSetAt: Date | null;
    lastSignInAt: Date | null;
    invitedAt: Date | null;
  }[] = [];

  /**
   * A throwaway colleague.
   *
   * These cases need an account that is not the one the suite signs in as —
   * deactivating yourself mid-suite ends it. They used to borrow a spare from
   * the seed, which held three staff; it now holds exactly one, so they make
   * their own and remove it afterwards. Less convenient, and no longer
   * dependent on how many people the fixtures happen to invent.
   */
  async function colleague() {
    return prisma.staff.create({
      data: {
        name: "Temporary Colleague",
        email: `colleague-${Date.now()}@example.invalid`,
        role: "Operations",
        permissions: ["viewOrders"],
        status: "active",
      },
    });
  }

  beforeAll(async () => {
    ({ app, http } = await startApp({ realGuard: true }));

    seededStaff = await prisma.staff.findMany({
      select: {
        id: true,
        status: true,
        passwordHash: true,
        passwordSetAt: true,
        lastSignInAt: true,
        invitedAt: true,
      },
    });

    // Capture instead of send. The log adapter would print the code to the
    // test output, which is noise, and would not let the test read it.
    const mail = app.get(MailSender);
    mail.send = async (message: MailMessage) => {
      sent.push(message);
    };
  });

  afterEach(async () => {
    sent.length = 0;
    // Codes and sessions accumulate; each test starts from nothing
    // outstanding so the 30-second resend window never crosses a boundary.
    await prisma.signInCode.deleteMany({});
    await prisma.session.deleteMany({});
  });

  afterAll(async () => {
    await prisma.signInCode.deleteMany({});
    await prisma.session.deleteMany({});
    await prisma.signInEvent.deleteMany({});

    for (const staff of seededStaff) {
      const { id, ...columns } = staff;
      await prisma.staff.update({ where: { id }, data: columns });
    }

    await app.close();
    await prisma.$disconnect();
  });

  /** The six digits out of the email, the way a person would read them. */
  function codeFromEmail(): string {
    const email = sent.at(-1);
    const match = /\b(\d{6})\b/.exec(email?.text ?? "");
    if (!match) throw new Error(`No code in: ${email?.subject ?? "(no email)"}`);
    return match[1]!;
  }

  async function requestCode(email: string) {
    return request(http).post("/auth/code").send({ email }).expect(202);
  }

  async function signIn(email = STAFF): Promise<string> {
    await requestCode(email);
    const { body } = await request(http)
      .post("/auth/code/verify")
      .send({ email, code: codeFromEmail() })
      .expect(200);

    return body.token as string;
  }

  // --- asking for a code ---------------------------------------------------

  describe("requesting a code", () => {
    it("emails a six-digit code to a staff address", async () => {
      await requestCode(STAFF);

      expect(sent).toHaveLength(1);
      expect(sent[0]!.to).toBe(STAFF);
      expect(sent[0]!.subject).toMatch(/^\d{6} is your airlock sign-in code$/);
      expect(codeFromEmail()).toMatch(/^\d{6}$/);
    });

    /**
     * The one behaviour a sign-in screen in a closed system must get right:
     * it cannot be used to find out who Acme employs.
     */
    it("answers an unknown address exactly like a known one", async () => {
      const known = await request(http).post("/auth/code").send({ email: STAFF });
      sent.length = 0;
      const unknown = await request(http)
        .post("/auth/code")
        .send({ email: UNKNOWN });

      expect(unknown.status).toBe(known.status);
      expect(unknown.body).toEqual(known.body);
      // And no email, because there is nobody to send one to.
      expect(sent).toHaveLength(0);
    });

    it("records the attempt for an unknown address, so the traffic is visible", async () => {
      await requestCode(UNKNOWN);

      const event = await prisma.signInEvent.findFirst({
        where: { email: UNKNOWN },
        orderBy: { at: "desc" },
      });
      expect(event).toMatchObject({ succeeded: false, reason: "No active account" });
    });

    /** The spec puts a 30-second wait on the Resend button. */
    it("does not send a second code within the resend window", async () => {
      await requestCode(STAFF);
      await requestCode(STAFF);

      expect(sent).toHaveLength(1);
    });

    it("refuses an address that is not an address", async () => {
      await request(http).post("/auth/code").send({ email: "not-an-email" }).expect(400);
    });

    it("will not send a code to a deactivated account", async () => {
      const staff = await colleague();
      await prisma.staff.update({
        where: { id: staff.id },
        data: { status: "inactive" },
      });

      try {
        await requestCode(staff.email);
        expect(sent).toHaveLength(0);
      } finally {
        await prisma.staff.delete({ where: { id: staff.id } });
      }
    });
  });

  // --- using a code --------------------------------------------------------

  describe("using a code", () => {
    it("signs in and hands back a token", async () => {
      await requestCode(STAFF);

      const { body } = await request(http)
        .post("/auth/code/verify")
        .send({ email: STAFF, code: codeFromEmail() })
        .expect(200);

      expect(body.token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
      expect(body.user).toMatchObject({
        kind: "staff",
        staff: { email: STAFF, role: "Administrator" },
      });
      expect(new Date(body.expiresAt).getTime()).toBeGreaterThan(Date.now());
    });

    it("says the spec's words for a wrong code", async () => {
      await requestCode(STAFF);

      const { body } = await request(http)
        .post("/auth/code/verify")
        .send({ email: STAFF, code: wrong(codeFromEmail()) })
        .expect(401);

      expect(body.error.message).toBe("That code isn't right. Try again.");
    });

    /** "After 5 tries: Please request a new code." */
    it("stops accepting guesses after five wrong ones", async () => {
      await requestCode(STAFF);
      const code = codeFromEmail();

      for (let attempt = 1; attempt <= CODE_MAX_ATTEMPTS; attempt += 1) {
        await request(http)
          .post("/auth/code/verify")
          .send({ email: STAFF, code: wrong(code) })
          .expect(401);
      }

      // Even the right code is refused now: the code itself is spent.
      const { body } = await request(http)
        .post("/auth/code/verify")
        .send({ email: STAFF, code })
        .expect(401);

      expect(body.error.message).toBe("Please request a new code.");
    });

    it("spends the code, so it cannot be used twice", async () => {
      await requestCode(STAFF);
      const code = codeFromEmail();

      await request(http)
        .post("/auth/code/verify")
        .send({ email: STAFF, code })
        .expect(200);

      await request(http)
        .post("/auth/code/verify")
        .send({ email: STAFF, code })
        .expect(401);
    });

    /**
     * A double-tapped sixth digit sends the same code twice. One session, not
     * two — the compare-and-swap on `usedAt` decides which request wins.
     */
    it("mints one session when the same code arrives twice at once", async () => {
      await requestCode(STAFF);
      const code = codeFromEmail();

      const results = await Promise.all([
        request(http).post("/auth/code/verify").send({ email: STAFF, code }),
        request(http).post("/auth/code/verify").send({ email: STAFF, code }),
      ]);

      const accepted = results.filter((result) => result.status === 200);
      expect(accepted).toHaveLength(1);
      expect(await prisma.session.count()).toBe(1);
    });

    /** "This code has expired. We've sent you a new one." */
    it("sends a fresh code when the old one has expired, and says so", async () => {
      await requestCode(STAFF);
      const expired = codeFromEmail();

      await prisma.signInCode.updateMany({
        where: { email: STAFF },
        data: {
          expiresAt: new Date(Date.now() - 1000),
          // Also age the row past the resend window, or the replacement is
          // throttled and the promise in the message would be a lie.
          createdAt: new Date(Date.now() - 60_000),
        },
      });

      const { body } = await request(http)
        .post("/auth/code/verify")
        .send({ email: STAFF, code: expired })
        .expect(401);

      expect(body.error.message).toBe(
        "This code has expired. We've sent you a new one.",
      );
      // And the new one works.
      expect(sent).toHaveLength(2);
      await request(http)
        .post("/auth/code/verify")
        .send({ email: STAFF, code: codeFromEmail() })
        .expect(200);
    });

    it("does not accept another address's code", async () => {
      await requestCode(STAFF);

      await request(http)
        .post("/auth/code/verify")
        .send({ email: UNKNOWN, code: codeFromEmail() })
        .expect(401);
    });
  });

  // --- the session ---------------------------------------------------------

  describe("the session", () => {
    it("opens the staff API with a bearer token", async () => {
      const token = await signIn();

      const { body } = await request(http)
        .get("/staff/me")
        .set("authorization", `Bearer ${token}`)
        .expect(200);

      expect(body.email).toBe(STAFF);
    });

    it("refuses the staff API without one", async () => {
      const { body } = await request(http).get("/products").expect(401);
      expect(body.error.message).toBe("Sign in to continue.");
    });

    it("refuses a token that is not one", async () => {
      for (const header of ["", "Bearer", "Bearer ", "Basic abc", "Bearer nope"]) {
        await request(http)
          .get("/products")
          .set("authorization", header)
          .expect(401);
      }
    });

    it("stops working after signing out", async () => {
      const token = await signIn();

      await request(http)
        .post("/auth/sign-out")
        .set("authorization", `Bearer ${token}`)
        .expect(204);

      await request(http)
        .get("/products")
        .set("authorization", `Bearer ${token}`)
        .expect(401);
    });

    it("signs out this session only, not the person's others", async () => {
      const first = await signIn();
      await prisma.signInCode.deleteMany({});
      const second = await signIn();

      await request(http)
        .post("/auth/sign-out")
        .set("authorization", `Bearer ${first}`)
        .expect(204);

      await request(http)
        .get("/products")
        .set("authorization", `Bearer ${second}`)
        .expect(200);
    });

    it("stops working when the session has expired", async () => {
      const token = await signIn();
      await prisma.session.updateMany({
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      await request(http)
        .get("/products")
        .set("authorization", `Bearer ${token}`)
        .expect(401);
    });

    /**
     * A live session against a deactivated account is refused. The account
     * wins: deactivating somebody has to take effect without hunting down
     * the browsers they left open.
     */
    it("stops working when the account is deactivated", async () => {
      const other = await colleague();
      await prisma.signInCode.deleteMany({});
      const token = await signIn(other.email);

      await prisma.staff.update({
        where: { id: other.id },
        data: { status: "inactive" },
      });

      try {
        await request(http)
          .get("/products")
          .set("authorization", `Bearer ${token}`)
          .expect(401);
      } finally {
        await prisma.session.deleteMany({ where: { staffId: other.id } });
        await prisma.signInEvent.deleteMany({ where: { staffId: other.id } });
        await prisma.signInCode.deleteMany({ where: { staffId: other.id } });
        await prisma.staff.delete({ where: { id: other.id } });
      }
    });

    it("records the sign-in against the person", async () => {
      const token = await signIn();

      const { body } = await request(http)
        .get("/auth/me/sign-ins")
        .set("authorization", `Bearer ${token}`)
        .expect(200);

      expect(body[0]).toMatchObject({ method: "code", succeeded: true });
      expect(body[0].device).toBeTypeOf("string");
      expect(body[0].at).toBeTypeOf("string");
    });
  });

  // --- the optional password ----------------------------------------------

  describe("the optional password", () => {
    const PASSWORD = "a long enough password";

    it("tells somebody with no password to use a code instead", async () => {
      const { body } = await request(http)
        .post("/auth/password")
        .send({ email: STAFF, password: PASSWORD })
        .expect(401);

      expect(body.error.message).toBe(
        "You haven't set a password yet. Sign in with a code.",
      );
    });

    it("sets one from my account, and emails about it", async () => {
      const token = await signIn();
      sent.length = 0;

      await request(http)
        .put("/auth/me/password")
        .set("authorization", `Bearer ${token}`)
        .send({ password: PASSWORD })
        .expect(204);

      expect(sent.at(-1)!.subject).toBe("Your airlock password was changed");

      const { body } = await request(http)
        .post("/auth/password")
        .send({ email: STAFF, password: PASSWORD })
        .expect(200);
      expect(body.user.staff.hasPassword).toBe(true);
    });

    it("needs the current one to change it", async () => {
      const token = await signIn();

      await request(http)
        .put("/auth/me/password")
        .set("authorization", `Bearer ${token}`)
        .send({ password: "another long password" })
        .expect(400);

      await request(http)
        .put("/auth/me/password")
        .set("authorization", `Bearer ${token}`)
        .send({ current: "not it", password: "another long password" })
        .expect(401);

      await request(http)
        .put("/auth/me/password")
        .set("authorization", `Bearer ${token}`)
        .send({ current: PASSWORD, password: "another long password" })
        .expect(204);
    });

    it("refuses a password that is too short to be one", async () => {
      const token = await signIn();

      await request(http)
        .put("/auth/me/password")
        .set("authorization", `Bearer ${token}`)
        .send({ current: "another long password", password: "short" })
        .expect(400);
    });

    it("removes it, leaving the code as the way in", async () => {
      const token = await signIn();
      sent.length = 0;

      await request(http)
        .delete("/auth/me/password")
        .set("authorization", `Bearer ${token}`)
        .expect(204);

      expect(sent.at(-1)!.subject).toMatch(/password on your airlock account/);

      const { body } = await request(http)
        .post("/auth/password")
        .send({ email: STAFF, password: "another long password" })
        .expect(401);
      expect(body.error.message).toContain("Sign in with a code");
    });

    it("records a failed password attempt too", async () => {
      const before = await prisma.signInEvent.count({
        where: { email: STAFF, method: "password", succeeded: false },
      });

      await request(http)
        .post("/auth/password")
        .send({ email: STAFF, password: "wrong one entirely" })
        .expect(401);

      expect(
        await prisma.signInEvent.count({
          where: { email: STAFF, method: "password", succeeded: false },
        }),
      ).toBe(before + 1);
    });
  });

  // --- a password change ends the other sessions -------------------------

  /**
   * Changing a password is what somebody does when they think it is known.
   * A change that leaves their other sessions signed in has not locked
   * anybody out, so every change and removal revokes them. The session that
   * made the change stays; when an Administrator removes a colleague's
   * password, none of the colleague's do.
   */
  describe("a password change ends the other sessions", () => {
    const PASSWORD = "a long enough password";

    // Owned here rather than inherited. The seed gives the administrator a
    // password, and setPassword asks for the current one when there is one,
    // so whether these cases pass must not depend on an earlier case in the
    // file having removed it. afterAll puts the seeded columns back.
    beforeEach(async () => {
      await prisma.staff.update({
        where: { email: STAFF },
        data: { passwordHash: null, passwordSetAt: null },
      });
    });

    /** A second sign-in for the same person, past the resend window. */
    async function secondSession(email: string): Promise<string> {
      await prisma.signInCode.deleteMany({});
      return signIn(email);
    }

    const alive = (token: string) =>
      request(http).get("/auth/me").set("authorization", `Bearer ${token}`);

    it("leaves my other sessions alone when I set one for the first time", async () => {
      const here = await signIn();
      const elsewhere = await secondSession(STAFF);

      await request(http)
        .put("/auth/me/password")
        .set("authorization", `Bearer ${here}`)
        .send({ password: PASSWORD })
        .expect(204);

      // There was no credential to leak, so nothing is signed out.
      await alive(here).expect(200);
      await alive(elsewhere).expect(200);
    });

    it("revokes my other sessions when I change it, and keeps this one", async () => {
      const here = await signIn();
      await request(http)
        .put("/auth/me/password")
        .set("authorization", `Bearer ${here}`)
        .send({ password: PASSWORD })
        .expect(204);
      const elsewhere = await secondSession(STAFF);

      await request(http)
        .put("/auth/me/password")
        .set("authorization", `Bearer ${here}`)
        .send({ current: PASSWORD, password: "another long password" })
        .expect(204);

      await alive(here).expect(200);
      await alive(elsewhere).expect(401);
    });

    it("revokes my other sessions when I remove it, and keeps this one", async () => {
      const here = await signIn();
      await request(http)
        .put("/auth/me/password")
        .set("authorization", `Bearer ${here}`)
        .send({ password: PASSWORD })
        .expect(204);
      const elsewhere = await secondSession(STAFF);

      await request(http)
        .delete("/auth/me/password")
        .set("authorization", `Bearer ${here}`)
        .expect(204);

      await alive(here).expect(200);
      await alive(elsewhere).expect(401);
    });

    async function withPassword() {
      const other = await colleague();
      await prisma.signInCode.deleteMany({});
      const token = await signIn(other.email);
      await request(http)
        .put("/auth/me/password")
        .set("authorization", `Bearer ${token}`)
        .send({ password: PASSWORD })
        .expect(204);
      return { other, token };
    }

    async function forget(staffId: string) {
      await prisma.session.deleteMany({ where: { staffId } });
      await prisma.signInEvent.deleteMany({ where: { staffId } });
      await prisma.signInCode.deleteMany({ where: { staffId } });
      await prisma.staff.delete({ where: { id: staffId } });
    }

    describe("an Administrator removing a colleague's", () => {
      it("removes it, signs them out everywhere, and says who did it", async () => {
        const { other, token } = await withPassword();
        await prisma.signInCode.deleteMany({});
        const admin = await signIn();
        sent.length = 0;

        try {
          await request(http)
            .delete(`/staff/${other.id}/password`)
            .set("authorization", `Bearer ${admin}`)
            .expect(200);

          const row = await prisma.staff.findUniqueOrThrow({ where: { id: other.id } });
          expect(row.passwordHash).toBeNull();
          expect(row.passwordSetAt).toBeNull();

          await alive(token).expect(401);
          // The Administrator doing it is not signed out by it.
          await alive(admin).expect(200);

          const email = sent.at(-1)!;
          expect(email.to).toBe(other.email);
          expect(email.text).toContain(ACTING.name);
        } finally {
          await forget(other.id);
        }
      });

      it("refuses the Administrator's own, which belongs to My account", async () => {
        const admin = await signIn();
        await request(http)
          .put("/auth/me/password")
          .set("authorization", `Bearer ${admin}`)
          .send({ password: PASSWORD })
          .expect(204);
        const me = await prisma.staff.findUniqueOrThrow({ where: { email: STAFF } });

        const { body } = await request(http)
          .delete(`/staff/${me.id}/password`)
          .set("authorization", `Bearer ${admin}`)
          .expect(409);

        expect(body.error.message).toContain("My account");
        const after = await prisma.staff.findUniqueOrThrow({ where: { id: me.id } });
        expect(after.passwordHash).not.toBeNull();
      });

      it("refuses anybody who is not an Administrator", async () => {
        const { other, token } = await withPassword();
        const me = await prisma.staff.findUniqueOrThrow({ where: { email: STAFF } });

        try {
          await request(http)
            .delete(`/staff/${me.id}/password`)
            .set("authorization", `Bearer ${token}`)
            .expect(403);
        } finally {
          await forget(other.id);
        }
      });

      /**
       * The route needs the switch as well as the role, like every other
       * route on the Users screen. An Administrator whose manageUsers was
       * turned off would otherwise hold this authority with no screen that
       * exposes it.
       */
      it("refuses an Administrator without the manage users switch", async () => {
        const target = await withPassword();
        const admin = await prisma.staff.create({
          data: {
            name: "Switchless Administrator",
            email: `switchless-${Date.now()}@example.invalid`,
            role: "Administrator",
            permissions: [],
            status: "active",
          },
        });
        await prisma.signInCode.deleteMany({});
        const token = await signIn(admin.email);

        try {
          await request(http)
            .delete(`/staff/${target.other.id}/password`)
            .set("authorization", `Bearer ${token}`)
            .expect(403);
        } finally {
          await forget(target.other.id);
          await forget(admin.id);
        }
      });

      it("answers 409 for an account with no password to remove", async () => {
        const other = await colleague();
        const admin = await signIn();

        try {
          await request(http)
            .delete(`/staff/${other.id}/password`)
            .set("authorization", `Bearer ${admin}`)
            .expect(409);
        } finally {
          await forget(other.id);
        }
      });
    });

    /**
     * Acme asked for this (decision log, 26 Nov 2026): an Administrator types a
     * new password twice. Same gates as removal, and every one of the
     * person's sessions ends, as it does there.
     */
    describe("an Administrator resetting a colleague's", () => {
      const NEW = "the one the admin typed";

      function reset(token: string, staffId: string, body: object) {
        return request(http)
          .put(`/staff/${staffId}/password`)
          .set("authorization", `Bearer ${token}`)
          .send(body);
      }

      it("resets it, signs them out everywhere, and says who did it", async () => {
        const { other, token } = await withPassword();
        await prisma.signInCode.deleteMany({});
        const admin = await signIn();
        sent.length = 0;

        try {
          await reset(admin, other.id, { password: NEW, confirm: NEW }).expect(200);

          await alive(token).expect(401);
          await alive(admin).expect(200);

          const email = sent.at(-1)!;
          expect(email.to).toBe(other.email);
          expect(email.kind).toBe("password-reset");
          expect(email.text).toContain(ACTING.name);

          // The old one no longer works and the new one does.
          await request(http)
            .post("/auth/password")
            .send({ email: other.email, password: PASSWORD })
            .expect(401);
          const { body } = await request(http)
            .post("/auth/password")
            .send({ email: other.email, password: NEW })
            .expect(200);
          expect(body.user.staff.hasPassword).toBe(true);
        } finally {
          await forget(other.id);
        }
      });

      it("gives a password to somebody who had none", async () => {
        const other = await colleague();
        const admin = await signIn();

        try {
          await reset(admin, other.id, { password: NEW, confirm: NEW }).expect(200);

          const row = await prisma.staff.findUniqueOrThrow({ where: { id: other.id } });
          expect(row.passwordHash).not.toBeNull();
          expect(row.passwordSetAt).not.toBeNull();
        } finally {
          await forget(other.id);
        }
      });

      it("refuses two passwords that do not match, or one too short", async () => {
        const other = await colleague();
        const admin = await signIn();

        try {
          const { body } = await reset(admin, other.id, {
            password: NEW,
            confirm: `${NEW}!`,
          }).expect(400);
          expect(JSON.stringify(body)).toContain("do not match");

          await reset(admin, other.id, { password: "short", confirm: "short" }).expect(
            400,
          );

          const row = await prisma.staff.findUniqueOrThrow({ where: { id: other.id } });
          expect(row.passwordHash).toBeNull();
        } finally {
          await forget(other.id);
        }
      });

      it("refuses the Administrator's own, which belongs to My account", async () => {
        const admin = await signIn();
        const me = await prisma.staff.findUniqueOrThrow({ where: { email: STAFF } });

        const { body } = await reset(admin, me.id, {
          password: NEW,
          confirm: NEW,
        }).expect(409);

        expect(body.error.message).toContain("My account");
        await alive(admin).expect(200);
      });

      it("refuses anybody who is not an Administrator", async () => {
        const { other, token } = await withPassword();
        const me = await prisma.staff.findUniqueOrThrow({ where: { email: STAFF } });

        try {
          await reset(token, me.id, { password: NEW, confirm: NEW }).expect(403);
        } finally {
          await forget(other.id);
        }
      });

      it("refuses an Administrator without the manage users switch", async () => {
        const target = await colleague();
        const admin = await prisma.staff.create({
          data: {
            name: "Switchless Administrator",
            email: `switchless-${Date.now()}@example.invalid`,
            role: "Administrator",
            permissions: [],
            status: "active",
          },
        });
        await prisma.signInCode.deleteMany({});
        const token = await signIn(admin.email);

        try {
          await reset(token, target.id, { password: NEW, confirm: NEW }).expect(403);
        } finally {
          await forget(target.id);
          await forget(admin.id);
        }
      });
    });
  });

  // --- my account ----------------------------------------------------------

  describe("my account", () => {
    it("answers who I am", async () => {
      const token = await signIn();

      const { body } = await request(http)
        .get("/auth/me")
        .set("authorization", `Bearer ${token}`)
        .expect(200);

      expect(body).toMatchObject({ kind: "staff", staff: { email: STAFF } });
    });

    it("remembers my theme", async () => {
      const token = await signIn();

      await request(http)
        .patch("/auth/me/theme")
        .set("authorization", `Bearer ${token}`)
        .send({ theme: "semi-dark" })
        .expect(204);

      const staff = await prisma.staff.findUniqueOrThrow({
        where: { email: STAFF },
        select: { theme: true },
      });
      // Stored as a mapped enum value; "semi-dark" is not an identifier.
      expect(staff.theme).toBe("semi_dark");

      await request(http)
        .patch("/auth/me/theme")
        .set("authorization", `Bearer ${token}`)
        .send({ theme: "light" })
        .expect(204);
    });

    it("refuses a theme that does not exist", async () => {
      const token = await signIn();

      await request(http)
        .patch("/auth/me/theme")
        .set("authorization", `Bearer ${token}`)
        .send({ theme: "midnight" })
        .expect(400);
    });
  });
});

/** A code that is definitely not the right one. */
function wrong(code: string): string {
  return code === "000000" ? "111111" : "000000";
}


import { z } from "zod";
import { roleSchema, staffSchema } from "./staff.js";

/**
 * Signing in.
 *
 * The product's rule, from both specs: **email plus a 6-digit code**, with a
 * password as an optional extra for staff only. There is no sign-up and no
 * self-service "forgot password": a code is the recovery path. An
 * Administrator may also remove a colleague's password, or reset it to one
 * they type in (decision log, 26 Nov 2026).
 *
 * Nothing here is specific to a mail provider. A code is sent through a port
 * (see MailSender in the API), so the choice between a log line, Mailpit and
 * a real provider is one adapter and no change to any of this.
 */

/** Trimmed and lowercased, because people capitalise their own addresses. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address");

export const requestCodeSchema = z.object({ email: emailSchema });
export type RequestCodeInput = z.infer<typeof requestCodeSchema>;

/**
 * Six digits as a string, not a number.
 *
 * A code may begin with a zero, and `000123` as a number is 123. Keeping it
 * text also means the six boxes on screen can be joined and sent as typed.
 */
export const signInCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "Enter the 6-digit code from your email");

export const verifyCodeSchema = z.object({
  email: emailSchema,
  code: signInCodeSchema,
});
export type VerifyCodeInput = z.infer<typeof verifyCodeSchema>;

/**
 * No complexity rules beyond a length floor.
 *
 * Length is the only requirement that reliably helps, and a password here is
 * a convenience on top of a code rather than the thing protecting the
 * account. Rules that force a symbol produce `Password1!` and a sticky note.
 */
export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(200, "That is longer than 200 characters");

export const passwordSignInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password"),
});
export type PasswordSignInInput = z.infer<typeof passwordSignInSchema>;

/**
 * Setting or changing a password from My account.
 *
 * `current` is required only when one is already set, which the API checks
 * rather than trusting the caller to say.
 */
export const setPasswordSchema = z.object({
  current: z.string().optional(),
  password: passwordSchema,
});
export type SetPasswordInput = z.infer<typeof setPasswordSchema>;

/**
 * An Administrator resetting a colleague's password from the Users panel.
 *
 * Typed twice, as Acme asked, and the two must match. The API checks the match
 * too, so a caller that skips the form cannot set a password nobody saw twice.
 * No current password: the person it belongs to is not the one typing.
 */
export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((input) => input.password === input.confirm, {
    path: ["confirm"],
    message: "Those two passwords do not match.",
  });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

/** How somebody got in, which the sign-in history shows. */
export const signInMethodSchema = z.enum(["code", "password"]);
export type SignInMethod = z.infer<typeof signInMethodSchema>;

/**
 * The three themes the admin panel is specified with.
 *
 * Remembered per person, so it lives on the staff row rather than only in a
 * cookie — somebody who signs in on a second machine should find the theme
 * they chose.
 */
export const themeSchema = z.enum(["light", "semi-dark", "dark"]);
export type Theme = z.infer<typeof themeSchema>;

/** The three, in the order they are offered. */
export const THEMES = themeSchema.options;

/**
 * A year. The theme is a preference, not a session: somebody who signs out
 * and back in should not be shown a white screen they already rejected.
 */
export const THEME_COOKIE_MAX_AGE = 365 * 24 * 60 * 60;

export const setThemeSchema = z.object({ theme: themeSchema });
export type SetThemeInput = z.infer<typeof setThemeSchema>;

/**
 * Who is signed in.
 *
 * A union because the same machinery signs in both Acme staff and a client:
 * one code table, one session table, one guard. The customer app's half of
 * the API is not built yet, but the shape is settled here so adding it is
 * not a migration.
 */
export const sessionUserSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("staff"), staff: staffSchema }),
  z.object({
    kind: z.literal("client"),
    client: z.object({
      id: z.string().min(1),
      code: z.string().min(1),
      name: z.string().min(1),
      email: emailSchema,
    }),
  }),
]);
export type SessionUser = z.infer<typeof sessionUserSchema>;

/** What a successful sign-in hands back. */
export interface SignedIn {
  /**
   * The session token, sent as a bearer on every later request.
   *
   * Opaque and random: the API stores only a hash of it, so a leaked
   * database does not hand over live sessions. The admin keeps it in an
   * HttpOnly cookie on its own origin; the mobile app keeps it in secure
   * storage.
   */
  token: string;
  expiresAt: string;
  user: SessionUser;
}

/** One row of the sign-in history the spec asks for, per person. */
export interface SignInRecord {
  id: string;
  at: string;
  method: SignInMethod;
  /** Parsed from the user agent: "Chrome on macOS". Never the raw string. */
  device: string;
  /** As close as an IP gets without a lookup service. May be empty. */
  location: string;
  ip: string;
  /** A failed attempt is history too: it is how you notice someone trying. */
  succeeded: boolean;
}

/**
 * How long a code lives, and how many goes you get.
 *
 * The spec fixes the second one: "After 5 tries: Please request a new code."
 * Ten minutes is ours — long enough for an email to arrive and be read on
 * another device, short enough that a code left in an inbox is not a key.
 */
export const CODE_TTL_MINUTES = 10;
export const CODE_MAX_ATTEMPTS = 5;

/** The spec's "Resend code (after 30 seconds)". */
export const CODE_RESEND_SECONDS = 30;

/**
 * "Staff are signed out automatically after a period of inactivity."
 *
 * Idle rather than absolute: the session is extended whenever it is used, so
 * somebody working all day is not thrown out mid-order, and a session left
 * open on a kitchen tablet dies on its own. The client app is deliberately
 * different — the spec promises a client stays signed in until they sign
 * out — so it gets a long window instead.
 */
export const STAFF_IDLE_HOURS = 12;
export const CLIENT_IDLE_DAYS = 90;

/** Roles that may remove or reset somebody else's password. See spec §7. */
export const MAY_MANAGE_PASSWORDS: ReadonlySet<z.infer<typeof roleSchema>> =
  new Set(["Administrator"]);

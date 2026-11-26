import { CODE_TTL_MINUTES } from "@app/contracts";
import type { MailMessage } from "./mail-sender.js";

/**
 * The four messages the product sends.
 *
 * Plain text on purpose. Each one is three lines and a number; an HTML
 * version would be two templates to keep in step for no gain, and plain text
 * is what survives every mail client Acme's kitchens use.
 *
 * The tone is the spec's: a closed system that Acme runs, addressed to someone
 * who was invited to it.
 */

export function signInCodeEmail(to: string, code: string): MailMessage {
  return {
    to,
    kind: "sign-in-code",
    subject: `${code} is your airlock sign-in code`,
    text: [
      `Your sign-in code is ${code}`,
      "",
      `It works once and expires in ${CODE_TTL_MINUTES} minutes.`,
      "",
      "If you did not ask to sign in, you can ignore this email — somebody",
      "typed your address and nothing has happened to your account.",
      "",
      "— Acme Foods",
    ].join("\n"),
  };
}

/**
 * The spec's "they get an invitation email ('Sign in with this email')".
 *
 * Carries no link that signs anyone in: the invitation tells you the address
 * to use, and the code flow does the rest. A magic link in here would be a
 * second way in to maintain, and one that sits in an inbox forever.
 */
export function invitationEmail(
  to: string,
  name: string,
  adminUrl: string,
): MailMessage {
  return {
    to,
    kind: "invitation",
    subject: "You have been added to airlock",
    text: [
      `Hello ${name},`,
      "",
      "Acme has created an account for you on airlock, the admin panel for",
      "clients, products and orders.",
      "",
      `Sign in with this email address: ${to}`,
      `  ${adminUrl}/sign-in`,
      "",
      "You do not need a password. Enter your email and we will send you a",
      "6-digit code. You can set a password later in My account if you",
      "would rather use one.",
      "",
      "— Acme Foods",
    ].join("\n"),
  };
}

/** The spec's "Your airlock password was changed" security email. */
export function passwordChangedEmail(to: string, name: string): MailMessage {
  return {
    to,
    kind: "password-changed",
    subject: "Your airlock password was changed",
    text: [
      `Hello ${name},`,
      "",
      "The password on your airlock account was just changed.",
      "",
      "If that was you, there is nothing to do. If it was not, sign in with a",
      "code and remove the password from My account, then tell your",
      "administrator.",
      "",
      "— Acme Foods",
    ].join("\n"),
  };
}

/**
 * Sent when an Administrator resets somebody's password to one they typed.
 *
 * Names who did it, as the removal email does. The person was not there, and
 * an account whose password changed without them is the one that most needs
 * to say so.
 */
export function passwordResetEmail(
  to: string,
  name: string,
  byName: string,
): MailMessage {
  return {
    to,
    kind: "password-reset",
    subject: "The password on your airlock account was reset",
    text: [
      `Hello ${name},`,
      "",
      `${byName} reset the password on your airlock account, and you have`,
      "been signed out everywhere. Ask them for the new password, or sign in",
      "with an emailed 6-digit code instead.",
      "",
      "You can change the password to one of your own in My account.",
      "",
      "Acme Foods",
    ].join("\n"),
  };
}

/**
 * Sent when a password is removed, by its owner or by an Administrator.
 *
 * The spec only names the "changed" email, but removal is the same category
 * of event — the way you get into the account has changed — and a silent
 * removal is exactly what somebody who had taken over an account would want.
 */
export function passwordRemovedEmail(
  to: string,
  name: string,
  byName: string,
): MailMessage {
  return {
    to,
    kind: "password-removed",
    subject: "The password on your airlock account was removed",
    text: [
      `Hello ${name},`,
      "",
      `${byName} removed the password on your airlock account.`,
      "",
      "You can still sign in: enter your email and we will send you a",
      "6-digit code. Set a new password in My account whenever you like.",
      "",
      "— Acme Foods",
    ].join("\n"),
  };
}

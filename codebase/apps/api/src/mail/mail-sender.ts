/**
 * Where email goes.
 *
 * A port with two adapters, for the same reason PhotoStorage is one: the
 * product needs to send a handful of transactional messages, and which
 * service carries them is a deployment question rather than a design one.
 *
 * This is also the answer to "do we need Twilio or similar before the auth
 * layer can be built?" — no. A sign-in code is an email, and an email is
 * this interface. Swapping the log adapter for SMTP, SES or a provider SDK
 * is one class and no change to the auth service.
 */
/**
 * What a message is, for logs.
 *
 * Logged in place of the subject. The sign-in code's subject *contains the
 * code*, so a line naming the subject puts a live credential in the log —
 * and a log line outlives the ten minutes the code is good for.
 */
export type MailKind =
  | "sign-in-code"
  | "invitation"
  | "password-changed"
  | "password-removed"
  | "password-reset";

export interface MailMessage {
  to: string;
  kind: MailKind;
  subject: string;
  /** Plain text. Every message here reads fine without HTML. */
  text: string;
}

export abstract class MailSender {
  abstract send(message: MailMessage): Promise<void>;
}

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
export interface MailMessage {
  to: string;
  subject: string;
  /** Plain text. Every message here reads fine without HTML. */
  text: string;
}

export abstract class MailSender {
  abstract send(message: MailMessage): Promise<void>;
}

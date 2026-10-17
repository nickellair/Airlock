import { Injectable, Logger } from "@nestjs/common";
import { MailSender, type MailMessage } from "./mail-sender.js";

/**
 * Prints the message instead of sending it.
 *
 * The default when SMTP_URL is unset, which makes a fresh clone able to sign
 * in with nothing installed: request a code, read it out of the API log, type
 * it in. `assertProductionSecrets` refuses to let this adapter reach
 * production, where silently discarding a password-changed warning would be
 * a security hole rather than a convenience.
 */
@Injectable()
export class LogMailer extends MailSender {
  private readonly logger = new Logger(LogMailer.name);

  async send(message: MailMessage): Promise<void> {
    this.logger.log(
      `\n──── email (not sent: no SMTP_URL) ────\nTo: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n───────────────────────────────────────`,
    );
  }
}

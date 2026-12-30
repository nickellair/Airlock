import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import nodemailer, { type Transporter } from "nodemailer";
import type { Env } from "../config/env.js";
import { MailSender, type MailMessage } from "./mail-sender.js";

/**
 * Sends over SMTP.
 *
 * Used whenever SMTP_URL is set. In development that is Mailpit from
 * compose.yaml, which accepts anything and shows it at localhost:8026 —
 * deliberately a mail server that cannot reach a real Acme client from a
 * laptop.
 */
@Injectable()
export class SmtpMailer extends MailSender {
  private readonly logger = new Logger(SmtpMailer.name);
  private readonly transport: Transporter;
  private readonly from: string;

  constructor(config: ConfigService<Env, true>) {
    super();
    this.from = config.get("MAIL_FROM", { infer: true });
    this.transport = nodemailer.createTransport(
      config.get("SMTP_URL", { infer: true }),
    );
  }

  async send(message: MailMessage): Promise<void> {
    const { kind, ...mail } = message;
    await this.transport.sendMail({ from: this.from, ...mail });

    // The kind, never the subject: a sign-in code's subject *is* the code,
    // and a log line outlives the ten minutes that code is good for. The
    // recipient is logged because "did it go out, and where" is the whole
    // question when somebody says they never got it.
    this.logger.log(`Sent ${kind} to ${message.to}`);
  }
}

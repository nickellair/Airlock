import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../config/env.js";
import { LogMailer } from "./log-mailer.js";
import { MailSender } from "./mail-sender.js";
import { SmtpMailer } from "./smtp-mailer.js";

/**
 * Picks the adapter from the configuration, once, at boot.
 *
 * Global because two unrelated modules send email — auth sends codes, staff
 * sends invitations — and threading an import through both to reach one
 * process-wide service is noise.
 */
@Global()
@Module({
  providers: [
    {
      provide: MailSender,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        config.get("SMTP_URL", { infer: true })
          ? new SmtpMailer(config)
          : new LogMailer(),
    },
  ],
  exports: [MailSender],
})
export class MailModule {}

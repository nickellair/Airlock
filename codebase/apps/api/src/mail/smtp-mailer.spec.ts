import { ConfigService } from "@nestjs/config";
import { describe, expect, it, vi } from "vitest";
import nodemailer from "nodemailer";
import type { Env } from "../config/env.js";
import { SmtpMailer } from "./smtp-mailer.js";
import { signInCodeEmail, invitationEmail } from "./templates.js";

/**
 * Builds a mailer whose transport and logger are captured rather than real.
 */
function mailer() {
  const sendMail = vi.fn().mockResolvedValue(undefined);
  vi.spyOn(nodemailer, "createTransport").mockReturnValue({
    sendMail,
  } as unknown as ReturnType<typeof nodemailer.createTransport>);

  const config = {
    get: (key: string) =>
      key === "MAIL_FROM" ? "airlock <no-reply@acmefoods.example>" : "smtp://localhost:1025",
  } as unknown as ConfigService<Env, true>;

  const sent = new SmtpMailer(config);
  const logged: string[] = [];
  vi.spyOn(sent["logger"], "log").mockImplementation((m: unknown) => {
    logged.push(String(m));
  });

  return { sent, sendMail, logged };
}

describe("SmtpMailer", () => {
  /**
   * The regression this exists for: the subject of a sign-in code email *is*
   * the code, so logging the subject put a live credential into Log Analytics
   * for the workspace's retention — far longer than the code is valid.
   */
  it("never writes a sign-in code to the log", async () => {
    const { sent, logged } = mailer();

    await sent.send(signInCodeEmail("sam@acmefoods.example", "738345"));

    const line = logged.join(" ");
    expect(line).not.toContain("738345");
    expect(line).toContain("sign-in-code");
    // The recipient stays: "did it go out, and where" is the question asked.
    expect(line).toContain("sam@acmefoods.example");
  });

  it("logs the kind for every message, not the subject", async () => {
    const { sent, logged } = mailer();

    await sent.send(invitationEmail("alex@acmefoods.example", "Alex", "https://admin.example"));

    expect(logged.join(" ")).toContain("invitation");
    expect(logged.join(" ")).not.toContain("You have been added");
  });

  /** `kind` is ours, not SMTP's — it must not travel to the mail server. */
  it("does not send kind as a mail header", async () => {
    const { sent, sendMail } = mailer();

    await sent.send(signInCodeEmail("sam@acmefoods.example", "738345"));

    const payload = sendMail.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(payload).not.toHaveProperty("kind");
    expect(payload.subject).toContain("738345");
    expect(payload.from).toBe("airlock <no-reply@acmefoods.example>");
  });
});

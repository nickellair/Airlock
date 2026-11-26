import { Logger } from "@nestjs/common";
import type {
  PushMessage,
  PushReceipt,
  PushSender,
  PushTicket,
} from "./push-sender.js";

/**
 * Prints notifications instead of sending them.
 *
 * The default everywhere but production, like LogMailer: a developer moving an
 * order on a laptop should see what would have been sent, and must not reach
 * a real phone with a token left over from testing. The token is shortened in
 * the log, because a full one is enough to push to that phone.
 */
export class LogPushSender implements PushSender {
  private readonly logger = new Logger("PushSender");
  private sent = 0;

  async send(messages: readonly PushMessage[]): Promise<PushTicket[]> {
    return messages.map((message) => {
      this.sent += 1;
      this.logger.log({
        msg: "push not sent (log adapter)",
        to: `${message.to.slice(0, 24)}...`,
        title: message.title,
        body: message.body,
      });
      return { ok: true, ticketId: `log-${this.sent}` };
    });
  }

  async receipts(ticketIds: readonly string[]): Promise<Map<string, PushReceipt>> {
    return new Map(ticketIds.map((id) => [id, { ok: true } as const]));
  }
}

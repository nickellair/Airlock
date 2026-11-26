import { z } from "zod";
import type {
  PushMessage,
  PushReceipt,
  PushSender,
  PushTicket,
} from "./push-sender.js";

const SEND_URL = "https://exp.host/--/api/v2/push/send";
const RECEIPTS_URL = "https://exp.host/--/api/v2/push/getReceipts";

/** Expo's limits per request. */
const SEND_BATCH = 100;
const RECEIPT_BATCH = 1000;

/** A send that hangs must not hold a queue row past its claim. */
const TIMEOUT_MS = 10_000;

/**
 * The Android channel every order notification is posted to. The app creates
 * it with the same id at start-up; see apps/mobile/src/lib/notifications.ts.
 */
export const ORDER_CHANNEL_ID = "orders";

const errorShape = z.object({
  status: z.literal("error"),
  message: z.string().default(""),
  details: z.object({ error: z.string().optional() }).passthrough().optional(),
});

const ticketSchema = z.union([
  z.object({ status: z.literal("ok"), id: z.string() }),
  errorShape,
]);

const sendResponseSchema = z.object({ data: z.array(ticketSchema) });

const receiptSchema = z.union([z.object({ status: z.literal("ok") }), errorShape]);

const receiptsResponseSchema = z.object({
  data: z.record(z.string(), receiptSchema),
});

/**
 * Expo's push service, over its HTTP API.
 *
 * No SDK: the API is two JSON endpoints, and the SDK would add a dependency
 * for what fetch already does. Expo then delivers to Firebase Cloud Messaging
 * for Android and to Apple's push service for iOS, with the credentials
 * uploaded to the EAS project, so this process holds neither.
 */
export class ExpoPushSender implements PushSender {
  constructor(private readonly accessToken?: string) {}

  async send(messages: readonly PushMessage[]): Promise<PushTicket[]> {
    const tickets: PushTicket[] = [];

    for (let start = 0; start < messages.length; start += SEND_BATCH) {
      const batch = messages.slice(start, start + SEND_BATCH).map((message) => ({
        ...message,
        sound: "default",
        priority: "high",
        channelId: ORDER_CHANNEL_ID,
      }));

      const body = sendResponseSchema.parse(await this.post(SEND_URL, batch));

      if (body.data.length !== batch.length) {
        throw new Error(
          `Expo returned ${body.data.length} tickets for ${batch.length} messages.`,
        );
      }

      tickets.push(
        ...body.data.map((ticket): PushTicket =>
          ticket.status === "ok"
            ? { ok: true, ticketId: ticket.id }
            : {
                ok: false,
                error: ticket.details?.error ?? "Unknown",
                message: ticket.message,
              },
        ),
      );
    }

    return tickets;
  }

  async receipts(ticketIds: readonly string[]): Promise<Map<string, PushReceipt>> {
    const receipts = new Map<string, PushReceipt>();

    for (let start = 0; start < ticketIds.length; start += RECEIPT_BATCH) {
      const ids = ticketIds.slice(start, start + RECEIPT_BATCH);
      const body = receiptsResponseSchema.parse(
        await this.post(RECEIPTS_URL, { ids }),
      );

      for (const [id, receipt] of Object.entries(body.data)) {
        receipts.set(
          id,
          receipt.status === "ok"
            ? { ok: true }
            : {
                ok: false,
                error: receipt.details?.error ?? "Unknown",
                message: receipt.message,
              },
        );
      }
    }

    return receipts;
  }

  private async post(url: string, payload: unknown): Promise<unknown> {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        ...(this.accessToken ? { authorization: `Bearer ${this.accessToken}` } : {}),
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!response.ok) {
      // The body names the problem ("PUSH_TOO_MANY_EXPERIENCE_IDS" and the
      // like) and never carries a token, so it is safe to keep in the error.
      const text = (await response.text()).slice(0, 300);
      throw new Error(`Expo push responded ${response.status}: ${text}`);
    }

    return response.json();
  }
}

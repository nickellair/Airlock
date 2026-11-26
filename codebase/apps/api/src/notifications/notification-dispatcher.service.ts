import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { z } from "zod";
import { notificationText, type OrderNotificationKind } from "@app/contracts";
import type { Env } from "../config/env.js";
import { PrismaService } from "../prisma/prisma.service.js";
import {
  DEVICE_NOT_REGISTERED,
  PushSender,
  type PushMessage,
  type PushTicket,
} from "./push-sender.js";

/** How often each replica looks at the queue. A push lands within this. */
const POLL_MS = 2_000;
/** How often delivery receipts are fetched. Expo keeps them for a day. */
const RECEIPT_POLL_MS = 5 * 60_000;
/** Expo's guidance: receipts are ready about fifteen minutes after sending. */
const RECEIPT_DELAY_MS = 15 * 60_000;

/** Rows one tick takes on. The rest wait two seconds. */
const BATCH = 20;
/** How long a claim holds a row. Longer than the send timeout, with room. */
const CLAIM_MS = 60_000;
/** Then the row is marked failed, and the reason kept on it. */
const MAX_ATTEMPTS = 6;
/**
 * A notification older than this is not sent. "Acme has confirmed your order"
 * arriving the next day, after an outage, is worse than none: the order
 * itself already says so.
 */
const MAX_AGE_MS = 6 * 60 * 60_000;

/** 30s, 1m, 2m, 4m, 8m between attempts. */
function backoff(attempts: number): number {
  return 30_000 * 2 ** Math.max(0, attempts - 1);
}

const ticketsSchema = z.array(z.object({ token: z.string(), ticketId: z.string() }));

/**
 * Works the queue of order notifications.
 *
 * Inside the API, on a timer, like AssistantRetentionService: there is no job
 * runner in the image and one table of rows does not warrant a new service.
 * Every replica runs it. A row is claimed with a compare-and-swap update
 * before it is sent, the same technique OrdersService.advance uses, so two
 * replicas never send the same row, and a claim expires so a replica that
 * dies mid-send does not strand it.
 *
 * Nothing here can fail an order step. The step only wrote a row; this reads
 * it later, on its own time, and every failure is caught, recorded on the
 * row, and retried or given up on.
 *
 * Off under test, so a suite drives it by calling `drain` and
 * `checkReceipts` itself.
 */
@Injectable()
export class NotificationDispatcher
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(NotificationDispatcher.name);
  private timers: NodeJS.Timeout[] = [];
  private draining = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushSender,
    private readonly config: ConfigService<Env, true>,
  ) {}

  onApplicationBootstrap(): void {
    if (this.config.get("NODE_ENV", { infer: true }) === "test") return;

    this.timers = [
      setInterval(() => void this.tick(), POLL_MS),
      setInterval(() => void this.checkReceipts(), RECEIPT_POLL_MS),
    ];
    // Never what keeps a stopping process alive.
    for (const timer of this.timers) timer.unref();
  }

  onApplicationShutdown(): void {
    for (const timer of this.timers) clearInterval(timer);
    this.timers = [];
  }

  /** One tick at a time per replica: a slow send must not stack them up. */
  private async tick(): Promise<void> {
    if (this.draining) return;
    this.draining = true;
    try {
      await this.drain();
    } catch (error) {
      this.logger.error({ msg: "notification queue tick failed", err: error });
    } finally {
      this.draining = false;
    }
  }

  /** Sends what is due. Resolves with how many rows this call handled. */
  async drain(now: Date = new Date()): Promise<number> {
    const due = await this.prisma.orderNotification.findMany({
      where: this.claimable(now),
      orderBy: { createdAt: "asc" },
      take: BATCH,
      select: { id: true },
    });

    let handled = 0;

    for (const { id } of due) {
      // The claim. A replica that got here first has already moved
      // claimedUntil, so this matches nothing and the row is skipped.
      const { count } = await this.prisma.orderNotification.updateMany({
        where: { id, ...this.claimable(now) },
        data: {
          claimedUntil: new Date(now.getTime() + CLAIM_MS),
          attempts: { increment: 1 },
        },
      });

      if (count === 0) continue;

      await this.deliver(id, now);
      handled += 1;
    }

    return handled;
  }

  private claimable(now: Date) {
    return {
      status: "pending" as const,
      nextAttemptAt: { lte: now },
      OR: [{ claimedUntil: null }, { claimedUntil: { lt: now } }],
    };
  }

  private async deliver(id: string, now: Date): Promise<void> {
    const row = await this.prisma.orderNotification.findUniqueOrThrow({
      where: { id },
      select: {
        clientId: true,
        kind: true,
        reference: true,
        attempts: true,
        createdAt: true,
      },
    });

    if (now.getTime() - row.createdAt.getTime() > MAX_AGE_MS) {
      await this.finish(id, {
        status: "failed",
        lastError: "Not sent: too old by the time it could be.",
      });
      return;
    }

    const devices = await this.prisma.clientDevice.findMany({
      where: {
        clientId: row.clientId,
        // Only phones whose sign-in is still good, for a client still active.
        // A revoked session's device is deleted at sign-out; this is the
        // belt to that braces, and it covers expiry, which deletes nothing.
        session: { revokedAt: null, expiresAt: { gt: now } },
        client: { status: "active" },
      },
      select: { token: true },
    });

    if (devices.length === 0) {
      // Not a failure. Nobody is signed in to be told, and the order says it
      // anyway. Recorded so "was the client notified" has an honest answer.
      await this.finish(id, { status: "sent", sentAt: now, deviceCount: 0 });
      return;
    }

    const text = notificationText(row.kind as OrderNotificationKind, row.reference);
    const messages: PushMessage[] = devices.map((device) => ({
      to: device.token,
      title: text.title,
      body: text.body,
      data: { reference: row.reference, kind: row.kind },
    }));

    let tickets: PushTicket[];
    try {
      tickets = await this.push.send(messages);
    } catch (error) {
      await this.retryOrFail(id, row.attempts, now, describe(error));
      return;
    }

    const accepted: { token: string; ticketId: string }[] = [];
    const dead: string[] = [];
    const problems: string[] = [];

    tickets.forEach((ticket, index) => {
      const token = messages[index]!.to;
      if (ticket.ok) accepted.push({ token, ticketId: ticket.ticketId });
      else if (ticket.error === DEVICE_NOT_REGISTERED) dead.push(token);
      else problems.push(ticket.error);
    });

    await this.forget(dead);

    // Every phone refused for a reason other than being gone: worth another
    // go, since rate limits and provider faults are the usual causes.
    if (accepted.length === 0 && problems.length > 0) {
      await this.retryOrFail(id, row.attempts, now, problems.join(", "));
      return;
    }

    await this.finish(id, {
      status: "sent",
      sentAt: now,
      deviceCount: accepted.length,
      tickets: accepted,
      lastError: problems.length > 0 ? `Some phones refused: ${problems.join(", ")}` : "",
    });
  }

  private async retryOrFail(
    id: string,
    attempts: number,
    now: Date,
    error: string,
  ): Promise<void> {
    if (attempts >= MAX_ATTEMPTS) {
      this.logger.warn({ msg: "order notification given up", id, error });
      await this.finish(id, { status: "failed", lastError: error });
      return;
    }

    await this.finish(id, {
      status: "pending",
      nextAttemptAt: new Date(now.getTime() + backoff(attempts)),
      lastError: error,
    });
  }

  private async finish(
    id: string,
    data: {
      status: "pending" | "sent" | "failed";
      sentAt?: Date;
      deviceCount?: number;
      tickets?: { token: string; ticketId: string }[];
      nextAttemptAt?: Date;
      lastError?: string;
    },
  ): Promise<void> {
    await this.prisma.orderNotification.update({
      where: { id },
      data: { ...data, claimedUntil: null },
    });
  }

  /** A phone that uninstalled the app, or switched the token off. */
  private async forget(tokens: readonly string[]): Promise<void> {
    if (tokens.length === 0) return;
    await this.prisma.clientDevice.deleteMany({ where: { token: { in: [...tokens] } } });
  }

  /**
   * Asks Expo what happened to what it accepted, and forgets the phones that
   * turned out to be gone. Firebase and Apple only say so after the fact,
   * which is why this exists alongside the immediate tickets.
   *
   * Safe on every replica at once: two replicas checking the same row both
   * delete the same dead tokens and write the same timestamp.
   */
  async checkReceipts(now: Date = new Date()): Promise<number> {
    try {
      const rows = await this.prisma.orderNotification.findMany({
        where: {
          status: "sent",
          deviceCount: { gt: 0 },
          receiptsCheckedAt: null,
          sentAt: { lte: new Date(now.getTime() - RECEIPT_DELAY_MS) },
        },
        take: 100,
        select: { id: true, tickets: true },
      });

      if (rows.length === 0) return 0;

      const parsed = rows.map((row) => ({
        id: row.id,
        tickets: ticketsSchema.catch([]).parse(row.tickets),
      }));

      const receipts = await this.push.receipts(
        parsed.flatMap((row) => row.tickets.map((ticket) => ticket.ticketId)),
      );

      for (const row of parsed) {
        const dead: string[] = [];
        const problems: string[] = [];

        for (const ticket of row.tickets) {
          const receipt = receipts.get(ticket.ticketId);
          if (!receipt || receipt.ok) continue;
          if (receipt.error === DEVICE_NOT_REGISTERED) dead.push(ticket.token);
          else problems.push(receipt.error);
        }

        await this.forget(dead);
        await this.prisma.orderNotification.update({
          where: { id: row.id },
          data: {
            receiptsCheckedAt: now,
            ...(dead.length + problems.length > 0
              ? {
                  lastError: `Not delivered to ${dead.length + problems.length} of ${row.tickets.length} phones${
                    problems.length > 0 ? `: ${problems.join(", ")}` : ""
                  }`,
                }
              : {}),
          },
        });
      }

      return rows.length;
    } catch (error) {
      this.logger.error({ msg: "notification receipts check failed", err: error });
      return 0;
    }
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message.slice(0, 300) : "Unknown error";
}

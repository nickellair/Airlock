import { Injectable } from "@nestjs/common";
import type { AssistantTurn, AssistantTurnRequest } from "@app/contracts";
import { DAY_MS, startOfBusinessDay } from "../common/business-day.js";
import type { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { TurnRecord } from "./turn-runner.js";

/** How many messages one client business may send in a Dubai day. */
export const DAILY_TURN_LIMIT = 100;

/** How long a turn is kept before the retention sweep deletes it. */
export const RETENTION_DAYS = 90;

/**
 * A turn that reached the model counts toward the day's limit. One that
 * ended `unavailable` does not: an outage on Acme's side should not spend a
 * client's messages on their retries.
 */
const COUNTED = ["pending", "ok", "refused"] as const;

/**
 * The most turns of any kind one client may have recorded in a day.
 *
 * Turns that end `unavailable` are free, and free cannot mean unlimited: each
 * one still writes a row and may still have called the model. Three times the
 * daily limit leaves plenty of room to retry through an outage and stops a
 * client, or a stolen session, from filling the table.
 */
export const DAILY_ROW_CEILING = DAILY_TURN_LIMIT * 3;

const json = (value: unknown) => value as Prisma.InputJsonValue;

/**
 * The record of what clients and the Acme Assistant said to each other.
 *
 * This is the second of the two writes a client's request can cause, and it
 * is made the same way the first is (OrdersService.place): on the unscoped
 * client, by a service that is handed the client id from the request's scope
 * and never reads one from a body. Every query below names `clientId` itself.
 *
 * The record is for review only. Nothing here reads a turn back for a
 * client, and no route does either.
 */
@Injectable()
export class AssistantTurnStore {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Accepts a message for processing, or refuses it because the day's limit
   * is used up. Returns the id of the turn's row, or null when refused.
   *
   * The row is written first and counted second, on purpose. A turn takes
   * seconds, so counting first would let a burst of parallel requests all
   * see the same total and all get through. Written first, each request
   * sees the others' rows. At the limit two simultaneous requests can both
   * be refused, which errs on the side that costs nothing.
   *
   * A refused message leaves no row behind.
   */
  async reserve(
    clientId: string,
    sessionId: string,
    request: AssistantTurnRequest,
    now: Date = new Date(),
  ): Promise<string | null> {
    const row = await this.prisma.assistantTurn.create({
      data: {
        clientId,
        sessionId,
        at: now,
        message: request.message,
        history: json(request.history),
        cart: json(request.cart),
      },
      select: { id: true },
    });

    const sinceMidnight = { clientId, at: { gte: startOfBusinessDay(now) } };

    const [counted, recorded] = await Promise.all([
      this.prisma.assistantTurn.count({
        where: { ...sinceMidnight, status: { in: [...COUNTED] } },
      }),
      this.prisma.assistantTurn.count({ where: sinceMidnight }),
    ]);

    if (counted > DAILY_TURN_LIMIT || recorded > DAILY_ROW_CEILING) {
      await this.prisma.assistantTurn.delete({ where: { id: row.id } });
      return null;
    }

    return row.id;
  }

  /** Fills in a reserved turn once its reply exists. */
  async complete(id: string, turn: AssistantTurn, record: TurnRecord): Promise<void> {
    await this.prisma.assistantTurn.update({
      where: { id },
      data: {
        // `limited` never reaches here: a refused message has no row.
        status: turn.status === "limited" ? "refused" : turn.status,
        turn: json(turn),
        toolCalls: json(record.toolCalls),
        modelOutput: json(record.modelOutput),
        verdict: record.failure
          ? `${record.verdict}: ${record.failure.message}`.slice(0, 500)
          : record.verdict,
        model: record.model,
        promptVersion: record.promptVersion,
        latencyMs: record.latencyMs,
      },
    });
  }

  /** Deletes every turn older than the retention period. Returns how many. */
  async deleteExpired(now: Date = new Date()): Promise<number> {
    const { count } = await this.prisma.assistantTurn.deleteMany({
      where: { at: { lt: new Date(now.getTime() - RETENTION_DAYS * DAY_MS) } },
    });

    return count;
  }
}

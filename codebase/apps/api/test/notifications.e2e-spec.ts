import { randomBytes } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MOV_FILS } from "@app/contracts";
import { AuthService } from "../src/auth/auth.service.js";
import { NotificationDispatcher } from "../src/notifications/notification-dispatcher.service.js";
import {
  PushSender,
  type PushMessage,
  type PushReceipt,
  type PushTicket,
} from "../src/notifications/push-sender.js";
import { OrdersService } from "../src/orders/orders.service.js";
import { prisma } from "./prisma-test-client.js";
import { startApp } from "./test-app.js";

/**
 * Order push notifications, from the step that queues one to the phone that
 * would receive it.
 *
 * Expo is replaced by a recording sender whose answers each test chooses.
 * The dispatcher's timer is off under test, so every send here happens
 * because a test called `drain` or `checkReceipts`, at a time it chose.
 *
 * Like the order write tests, these write for real and put things back:
 * orders are restored, and notification rows go with the history entries
 * they hang off.
 */
class RecordingPushSender extends PushSender {
  sent: PushMessage[][] = [];
  answer: (messages: readonly PushMessage[]) => PushTicket[] = (messages) =>
    messages.map((_, index) => ({ ok: true, ticketId: `ticket-${this.sent.length}-${index}` }));
  receiptAnswer = new Map<string, PushReceipt>();

  async send(messages: readonly PushMessage[]): Promise<PushTicket[]> {
    this.sent.push([...messages]);
    return this.answer(messages);
  }

  async receipts(): Promise<Map<string, PushReceipt>> {
    return this.receiptAnswer;
  }

  reset(): void {
    this.sent = [];
    this.answer = (messages) =>
      messages.map((_, index) => ({ ok: true, ticketId: `ticket-${this.sent.length}-${index}` }));
    this.receiptAnswer = new Map();
  }
}

const token = () => `ExponentPushToken[${randomBytes(11).toString("hex")}]`;
const LATER = (minutes: number) => new Date(Date.now() + minutes * 60_000);

describe("order notifications", () => {
  const push = new RecordingPushSender();
  let app: INestApplication<App>;
  let dispatcher: NotificationDispatcher;
  let orders: OrdersService;

  let clientId: string;
  let sessions: string[] = [];

  beforeAll(async () => {
    ({ app } = await startApp({ push }));
    dispatcher = app.get(NotificationDispatcher);
    orders = app.get(OrdersService);

    const order = await prisma.order.findFirstOrThrow({
      where: { status: "placed", client: { status: "active" } },
      select: { clientId: true },
    });
    clientId = order.clientId;
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  beforeEach(() => push.reset());

  afterEach(async () => {
    // Devices go with their sessions.
    await prisma.session.deleteMany({ where: { id: { in: sessions } } });
    sessions = [];
    // Anything a test left in the queue must not be sent by the next one.
    await prisma.orderNotification.updateMany({
      where: { status: "pending" },
      data: { status: "failed", lastError: "left by a test" },
    });
  });

  /** A real sign-in for the client, with a phone registered on it. */
  async function phone(
    options: { revoked?: boolean; expired?: boolean; client?: string } = {},
  ): Promise<{ sessionId: string; token: string }> {
    const session = await prisma.session.create({
      data: {
        tokenHash: randomBytes(32).toString("hex"),
        clientId: options.client ?? clientId,
        expiresAt: options.expired ? new Date(Date.now() - 60_000) : LATER(60 * 24),
        revokedAt: options.revoked ? new Date() : null,
      },
      select: { id: true },
    });
    sessions.push(session.id);

    const value = token();
    await prisma.clientDevice.create({
      data: {
        clientId: options.client ?? clientId,
        sessionId: session.id,
        token: value,
        platform: "android",
      },
    });

    return { sessionId: session.id, token: value };
  }

  /** Runs `work` on a placed order of this client's, then puts it back. */
  async function onPlacedOrder<T>(work: (reference: string) => Promise<T>): Promise<T> {
    const order = await prisma.order.findFirstOrThrow({
      where: { clientId, status: "placed" },
      select: {
        id: true,
        reference: true,
        status: true,
        soNumber: true,
        shipmentNumber: true,
        invoiceNumber: true,
      },
    });
    const before = (
      await prisma.orderEvent.findMany({ where: { orderId: order.id }, select: { id: true } })
    ).map((event) => event.id);

    try {
      return await work(order.reference);
    } finally {
      await prisma.orderEvent.deleteMany({
        where: { orderId: order.id, id: { notIn: before } },
      });
      await prisma.order.update({
        where: { id: order.id },
        data: {
          status: order.status,
          soNumber: order.soNumber,
          shipmentNumber: order.shipmentNumber,
          invoiceNumber: order.invoiceNumber,
        },
      });
    }
  }

  const staff = {
    staffId: null as unknown as string,
    name: "Test harness",
    role: "Administrator" as const,
    permissions: [],
    divisions: null,
    sessionId: null,
    device: "Test harness",
    ip: "",
  };

  async function acknowledge(reference: string): Promise<void> {
    const actor = await prisma.staff.findFirstOrThrow({ select: { id: true } });
    await orders.advance(
      reference,
      { ...staff, staffId: actor.id },
      { soNumber: `SO-T${randomBytes(3).toString("hex").toUpperCase()}` },
    );
  }

  async function notificationOf(reference: string) {
    return prisma.orderNotification.findFirstOrThrow({
      where: { reference },
      orderBy: { createdAt: "desc" },
    });
  }

  describe("queueing", () => {
    it("queues one notification with the step, in the same write", async () => {
      await onPlacedOrder(async (reference) => {
        await acknowledge(reference);

        const queued = await prisma.orderNotification.findMany({
          where: { reference, status: "pending" },
          include: { orderEvent: { select: { action: true } } },
        });

        expect(queued).toHaveLength(1);
        expect(queued[0]!.kind).toBe("acknowledged");
        expect(queued[0]!.clientId).toBe(clientId);
        expect(queued[0]!.orderEvent.action).toBe("Acknowledged");
      });
    });

    it("queues nothing when the step is refused", async () => {
      await onPlacedOrder(async (reference) => {
        // Acknowledging asks for an SO number. Without one nothing moves.
        await expect(
          orders.advance(reference, { ...staff, staffId: "none" }, {}),
        ).rejects.toThrow();

        expect(
          await prisma.orderNotification.count({ where: { reference, status: "pending" } }),
        ).toBe(0);
      });
    });

    it("tells the client their order was received when they place it", async () => {
      const approved = await prisma.approvedProduct.findFirstOrThrow({
        where: {
          clientPriceFils: { gte: 1_000 },
          product: { status: "active" },
          client: { status: "active" },
        },
        include: { product: true, client: { include: { addresses: true } } },
      });
      const address = approved.client.addresses.find((candidate) => !candidate.removedAt)!;
      const quantity = Math.max(
        approved.moq ?? approved.product.moq ?? 1,
        Math.ceil(MOV_FILS / approved.clientPriceFils),
      );

      const { reference } = await orders.place(approved.clientId, {
        addressId: address.id,
        lines: [{ productId: approved.productId, quantity }],
      });

      try {
        const queued = await notificationOf(reference);
        expect(queued.kind).toBe("placed");
        expect(queued.clientId).toBe(approved.clientId);
      } finally {
        await prisma.order.deleteMany({ where: { reference } });
      }
    });
  });

  describe("sending", () => {
    it("sends to every phone signed in to the account, naming the order", async () => {
      const first = await phone();
      const second = await phone();

      await onPlacedOrder(async (reference) => {
        await acknowledge(reference);
        await dispatcher.drain();

        const sent = push.sent.flat();
        expect(sent.map((message) => message.to).sort()).toEqual(
          [first.token, second.token].sort(),
        );
        expect(sent[0]!.body).toContain(reference);
        expect(sent[0]!.data).toEqual({ reference, kind: "acknowledged" });

        const row = await notificationOf(reference);
        expect(row.status).toBe("sent");
        expect(row.deviceCount).toBe(2);
        expect(row.sentAt).not.toBeNull();
      });
    });

    it("never sends to a phone whose sign-in has ended", async () => {
      const live = await phone();
      await phone({ revoked: true });
      await phone({ expired: true });

      await onPlacedOrder(async (reference) => {
        await acknowledge(reference);
        await dispatcher.drain();

        expect(push.sent.flat().map((message) => message.to)).toEqual([live.token]);
      });
    });

    it("sends each step once, however often the queue is worked", async () => {
      await phone();

      await onPlacedOrder(async (reference) => {
        await acknowledge(reference);
        await Promise.all([dispatcher.drain(), dispatcher.drain()]);
        await dispatcher.drain();

        expect(push.sent.flat()).toHaveLength(1);
      });
    });

    it("records a step nobody was signed in to hear, without sending", async () => {
      await onPlacedOrder(async (reference) => {
        await prisma.clientDevice.deleteMany({ where: { clientId } });
        await acknowledge(reference);
        await dispatcher.drain();

        expect(push.sent).toHaveLength(0);
        const row = await notificationOf(reference);
        expect(row.status).toBe("sent");
        expect(row.deviceCount).toBe(0);
      });
    });

    it("tries again later when the push service cannot be reached", async () => {
      await phone();
      push.answer = () => {
        throw new Error("Expo push responded 503: unavailable");
      };

      await onPlacedOrder(async (reference) => {
        await acknowledge(reference);
        await dispatcher.drain();

        const row = await notificationOf(reference);
        expect(row.status).toBe("pending");
        expect(row.attempts).toBe(1);
        expect(row.lastError).toContain("503");
        expect(row.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());

        // Not due yet, so a second pass leaves it alone.
        push.reset();
        await dispatcher.drain();
        expect(push.sent).toHaveLength(0);

        // Once due, it goes.
        await dispatcher.drain(LATER(1));
        expect(push.sent.flat()).toHaveLength(1);
        expect((await notificationOf(reference)).status).toBe("sent");
      });
    });

    it("forgets a phone the push service says is gone", async () => {
      const gone = await phone();
      const kept = await phone();
      push.answer = (messages) =>
        messages.map((message, index) =>
          message.to === gone.token
            ? { ok: false, error: "DeviceNotRegistered", message: "gone" }
            : { ok: true, ticketId: `ticket-${index}` },
        );

      await onPlacedOrder(async (reference) => {
        await acknowledge(reference);
        await dispatcher.drain();

        expect(await prisma.clientDevice.count({ where: { token: gone.token } })).toBe(0);
        expect(await prisma.clientDevice.count({ where: { token: kept.token } })).toBe(1);
        expect((await notificationOf(reference)).deviceCount).toBe(1);
      });
    });

    it("forgets a phone its delivery receipt says is gone", async () => {
      const gone = await phone();

      await onPlacedOrder(async (reference) => {
        await acknowledge(reference);
        await dispatcher.drain();

        const row = await notificationOf(reference);
        const [ticket] = row.tickets as { ticketId: string }[];
        push.receiptAnswer = new Map([
          [ticket!.ticketId, { ok: false, error: "DeviceNotRegistered", message: "gone" }],
        ]);

        // Receipts are only asked for once Expo has had time to get them.
        expect(await dispatcher.checkReceipts()).toBe(0);
        expect(await dispatcher.checkReceipts(LATER(16))).toBeGreaterThan(0);

        expect(await prisma.clientDevice.count({ where: { token: gone.token } })).toBe(0);
        const checked = await notificationOf(reference);
        expect(checked.receiptsCheckedAt).not.toBeNull();
        expect(checked.lastError).toContain("Not delivered to 1 of 1");
      });
    });

    it("does not send a notification that is hours old", async () => {
      await phone();

      await onPlacedOrder(async (reference) => {
        await acknowledge(reference);
        await dispatcher.drain(LATER(7 * 60));

        expect(push.sent).toHaveLength(0);
        expect((await notificationOf(reference)).status).toBe("failed");
      });
    });
  });

  describe("PUT and DELETE /me/devices", () => {
    let client: TestClient;

    interface TestClient {
      app: INestApplication<App>;
      http: App;
      sessionId: string;
    }

    async function asClient(): Promise<TestClient> {
      const session = await prisma.session.create({
        data: {
          tokenHash: randomBytes(32).toString("hex"),
          clientId,
          expiresAt: LATER(60),
        },
        select: { id: true },
      });
      sessions.push(session.id);
      const started = await startApp({ client: { clientId, sessionId: session.id } });
      return { ...started, sessionId: session.id };
    }

    afterEach(async () => {
      await client?.app.close();
    });

    it("registers this phone under the session it signed in with", async () => {
      client = await asClient();
      const value = token();

      await request(client.http)
        .put("/me/devices")
        .send({ token: value, platform: "ios" })
        .expect(204);

      const device = await prisma.clientDevice.findUniqueOrThrow({ where: { token: value } });
      expect(device).toMatchObject({ clientId, sessionId: client.sessionId, platform: "ios" });

      // The same token again changes nothing.
      await request(client.http)
        .put("/me/devices")
        .send({ token: value, platform: "ios" })
        .expect(204);
      expect(await prisma.clientDevice.count({ where: { sessionId: client.sessionId } })).toBe(1);
    });

    it("keeps one token per session, the newest", async () => {
      client = await asClient();
      const older = token();
      const newer = token();

      await request(client.http).put("/me/devices").send({ token: older, platform: "android" });
      await request(client.http).put("/me/devices").send({ token: newer, platform: "android" });

      const devices = await prisma.clientDevice.findMany({
        where: { sessionId: client.sessionId },
        select: { token: true },
      });
      expect(devices).toEqual([{ token: newer }]);
    });

    it("refuses something that is not an Expo push token", async () => {
      client = await asClient();

      await request(client.http)
        .put("/me/devices")
        .send({ token: "not-a-token", platform: "android" })
        .expect(400);
    });

    it("removes this phone when asked", async () => {
      client = await asClient();
      const value = token();
      await request(client.http).put("/me/devices").send({ token: value, platform: "android" });

      await request(client.http).delete("/me/devices").expect(204);

      expect(await prisma.clientDevice.count({ where: { token: value } })).toBe(0);
    });

    it("stops a phone receiving them when it signs out", async () => {
      const signedIn = await phone();

      await app.get(AuthService).signOut(signedIn.sessionId);

      expect(await prisma.clientDevice.count({ where: { token: signedIn.token } })).toBe(0);
    });
  });
});

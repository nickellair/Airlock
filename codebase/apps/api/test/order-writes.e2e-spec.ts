import { Logger } from "nestjs-pino";
import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MOV_FILS, orderTotals } from "@app/contracts";
import { AppModule } from "../src/app.module.js";
import { ApiExceptionFilter } from "../src/common/errors/api-exception.filter.js";
import { OrdersService } from "../src/orders/orders.service.js";
import { prisma } from "./prisma-test-client.js";

/**
 * The order write path.
 *
 * These cannot use the `inRollback` helper the invariant tests use: the
 * service opens its own transactions through the application's Prisma client,
 * and Prisma does not nest them. So they write for real against the seeded
 * database and put it back — every test restores what it touched, and the
 * orders `place()` creates are deleted afterwards. If a run is interrupted,
 * `pnpm db:reset` returns the database to a known state.
 */
describe("order writes", () => {
  let app: INestApplication<App>;
  let http: App;
  let service: OrdersService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new ApiExceptionFilter(app.get(Logger)));
    await app.init();

    http = app.getHttpServer();
    service = app.get(OrdersService);
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  /** Runs `work` against an order, then puts the order back as it was. */
  async function restoring<T>(
    reference: string,
    work: () => Promise<T>,
  ): Promise<T> {
    const before = await prisma.order.findUniqueOrThrow({
      where: { reference },
      select: { id: true, status: true, soNumber: true },
    });
    const eventIds = (
      await prisma.orderEvent.findMany({
        where: { orderId: before.id },
        select: { id: true },
      })
    ).map((event) => event.id);

    try {
      return await work();
    } finally {
      await prisma.orderEvent.deleteMany({
        where: { orderId: before.id, id: { notIn: eventIds } },
      });
      await prisma.order.update({
        where: { id: before.id },
        data: { status: before.status, soNumber: before.soNumber },
      });
    }
  }

  async function referenceWithStatus(status: string): Promise<string> {
    const order = await prisma.order.findFirstOrThrow({
      where: { status: status as "placed" },
      select: { reference: true },
    });

    return order.reference;
  }

  describe("POST /orders/:reference/advance", () => {
    it("moves the order one step and records who did it", async () => {
      const reference = await referenceWithStatus("placed");

      await restoring(reference, async () => {
        const { body } = await request(http)
          .post(`/orders/${reference}/advance`)
          .send({ soNumber: "SO-99001" })
          .expect(200);

        expect(body.status).toBe("acknowledged");

        const after = await request(http).get(`/orders/${reference}`).expect(200);
        expect(after.body.status).toBe("acknowledged");
        expect(after.body.soNumber).toBe("SO-99001");
        expect(after.body.history.at(-1)).toMatchObject({
          action: "Acknowledged",
          by: "Sam Carter",
        });
      });
    });

    it("refuses to acknowledge without an SO number", async () => {
      const reference = await referenceWithStatus("placed");

      const { body } = await request(http)
        .post(`/orders/${reference}/advance`)
        .send({})
        .expect(400);

      expect(body.error.code).toBe("invalid_request");
      expect(body.error.message).toContain("SO number");

      const after = await prisma.order.findUniqueOrThrow({ where: { reference } });
      expect(after.status).toBe("placed");
    });

    it("rejects a malformed SO number and names the field", async () => {
      const reference = await referenceWithStatus("placed");

      const { body } = await request(http)
        .post(`/orders/${reference}/advance`)
        .send({ soNumber: "nope" })
        .expect(400);

      expect(body.error.issues?.[0]?.path).toBe("soNumber");
    });

    it("refuses to move a delivered order any further", async () => {
      const reference = await referenceWithStatus("delivered");

      const { body } = await request(http)
        .post(`/orders/${reference}/advance`)
        .send({})
        .expect(409);

      expect(body.error.code).toBe("conflict");
    });

    /**
     * The double-clicked button. Both requests read "placed", both try to
     * move it, and the compare-and-swap means the second writes nothing —
     * including no second history entry.
     */
    it("lets exactly one of two concurrent advances win", async () => {
      const reference = await referenceWithStatus("placed");

      await restoring(reference, async () => {
        const order = await prisma.order.findUniqueOrThrow({
          where: { reference },
          select: { id: true },
        });
        const before = await prisma.orderEvent.count({
          where: { orderId: order.id },
        });

        const results = await Promise.all([
          request(http)
            .post(`/orders/${reference}/advance`)
            .send({ soNumber: "SO-99002" }),
          request(http)
            .post(`/orders/${reference}/advance`)
            .send({ soNumber: "SO-99003" }),
        ]);

        const codes = results.map((result) => result.status).sort((a, b) => a - b);
        expect(codes).toEqual([200, 409]);

        const after = await prisma.orderEvent.count({ where: { orderId: order.id } });
        expect(after).toBe(before + 1);
      });
    });
  });

  describe("POST /orders/:reference/so-number", () => {
    it("corrects the number on an order that is already delivered", async () => {
      const reference = await referenceWithStatus("delivered");

      await restoring(reference, async () => {
        await request(http)
          .post(`/orders/${reference}/so-number`)
          .send({ soNumber: "SO-99004" })
          .expect(200);

        const { body } = await request(http).get(`/orders/${reference}`).expect(200);

        expect(body.soNumber).toBe("SO-99004");
        expect(body.status).toBe("delivered");
        expect(body.history.at(-1).action).toContain("SO-99004");
      });
    });
  });

  describe("OrdersService.place", () => {
    const placed: string[] = [];

    afterAll(async () => {
      for (const reference of placed) {
        await prisma.order.deleteMany({ where: { reference } });
      }
    });

    /** A client, a live branch, and an approved product dear enough to clear the MOV. */
    async function cart() {
      const approved = await prisma.approvedProduct.findFirstOrThrow({
        where: { clientPriceFils: { gte: 1_000 }, product: { status: "active" } },
        include: { product: true, client: { include: { addresses: true } } },
      });

      const address = approved.client.addresses.find(
        (candidate) => !candidate.removedAt,
      )!;
      const quantity = Math.max(
        approved.moq ?? approved.product.moq ?? 1,
        Math.ceil(MOV_FILS / approved.clientPriceFils),
      );

      return { approved, address, quantity };
    }

    it("prices every line from the approved range, not from the caller", async () => {
      const { approved, address, quantity } = await cart();

      const { reference } = await service.place(approved.clientId, {
        addressId: address.id,
        lines: [{ productId: approved.productId, quantity }],
      });
      placed.push(reference);

      const order = await prisma.order.findUniqueOrThrow({
        where: { reference },
        include: { lines: true, events: true },
      });

      expect(order.lines).toHaveLength(1);
      expect(order.lines[0]!.unitPriceFils).toBe(approved.clientPriceFils);
      expect(orderTotals(order.lines)).toEqual({
        subtotalFils: order.subtotalFils,
        vatFils: order.vatFils,
        totalFils: order.totalFils,
      });
    });

    it("freezes the product's own fields onto the line", async () => {
      const { approved, address, quantity } = await cart();

      const { reference } = await service.place(approved.clientId, {
        addressId: address.id,
        lines: [{ productId: approved.productId, quantity }],
      });
      placed.push(reference);

      const line = await prisma.orderLine.findFirstOrThrow({
        where: { order: { reference } },
      });

      expect(line.code).toBe(approved.product.code);
      expect(line.name).toBe(approved.product.name);
      expect(line.unit).toBe(approved.unit ?? approved.product.unit);
    });

    it("records the client as the actor, with no staff member", async () => {
      const { approved, address, quantity } = await cart();

      const { reference } = await service.place(approved.clientId, {
        addressId: address.id,
        lines: [{ productId: approved.productId, quantity }],
      });
      placed.push(reference);

      const event = await prisma.orderEvent.findFirstOrThrow({
        where: { order: { reference } },
      });

      expect(event.action).toBe("Placed");
      expect(event.byStaffId).toBeNull();
      expect(event.byName).toBe(approved.client.name);
    });

    it("refuses a product the client is not approved for", async () => {
      const { approved, address, quantity } = await cart();
      const unapproved = await prisma.product.findFirstOrThrow({
        where: { approved: { none: { clientId: approved.clientId } } },
      });

      await expect(
        service.place(approved.clientId, {
          addressId: address.id,
          lines: [{ productId: unapproved.id, quantity }],
        }),
      ).rejects.toThrow(/no longer available/i);
    });

    it("refuses a branch that belongs to another client", async () => {
      const { approved, quantity } = await cart();
      const foreign = await prisma.address.findFirstOrThrow({
        where: { clientId: { not: approved.clientId }, removedAt: null },
      });

      await expect(
        service.place(approved.clientId, {
          addressId: foreign.id,
          lines: [{ productId: approved.productId, quantity }],
        }),
      ).rejects.toThrow(/not available for this account/i);
    });

    it("refuses a cart below the minimum order value", async () => {
      const cheap = await prisma.approvedProduct.findFirstOrThrow({
        where: {
          clientPriceFils: { gt: 0, lt: MOV_FILS },
          moq: null,
          product: { status: "active", moq: null },
        },
        include: { client: { include: { addresses: true } } },
      });
      const address = cheap.client.addresses.find((a) => !a.removedAt)!;

      await expect(
        service.place(cheap.clientId, {
          addressId: address.id,
          lines: [{ productId: cheap.productId, quantity: 1 }],
        }),
      ).rejects.toThrow(/more to place your order/i);
    });

    it("refuses the same product twice", async () => {
      const { approved, address, quantity } = await cart();

      await expect(
        service.place(approved.clientId, {
          addressId: address.id,
          lines: [
            { productId: approved.productId, quantity },
            { productId: approved.productId, quantity },
          ],
        }),
      ).rejects.toThrow(/more than once/i);
    });
  });
});

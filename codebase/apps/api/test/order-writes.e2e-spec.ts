import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MOV_FILS, orderRevisionSchema, orderTotals } from "@app/contracts";
import { OrdersService } from "../src/orders/orders.service.js";
import { prisma } from "./prisma-test-client.js";
import { ACTING, startApp } from "./test-app.js";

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
    // Not a test of authentication: see test-app.ts.
    ({ app, http } = await startApp());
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
      select: {
        id: true,
        status: true,
        soNumber: true,
        shipmentNumber: true,
        invoiceNumber: true,
      },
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
        data: {
          status: before.status,
          soNumber: before.soNumber,
          shipmentNumber: before.shipmentNumber,
          invoiceNumber: before.invoiceNumber,
        },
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
          by: ACTING.name,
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

    it("asks for a shipment number to dispatch and an invoice number to deliver", async () => {
      const reference = await referenceWithStatus("acknowledged");

      await restoring(reference, async () => {
        const refused = await request(http)
          .post(`/orders/${reference}/advance`)
          .send({})
          .expect(400);
        expect(refused.body.error.message).toContain("Shipment number");

        // A number the step did not ask for is ignored, not written.
        const dispatched = await request(http)
          .post(`/orders/${reference}/advance`)
          .send({ shipmentNumber: "99001", invoiceNumber: "99002" })
          .expect(200);
        expect(dispatched.body).toMatchObject({ status: "dispatched", shipmentNumber: "99001" });

        const mid = await request(http).get(`/orders/${reference}`).expect(200);
        expect(mid.body.shipmentNumber).toBe("99001");
        expect(mid.body.invoiceNumber).toBeUndefined();

        const stuck = await request(http)
          .post(`/orders/${reference}/advance`)
          .send({})
          .expect(400);
        expect(stuck.body.error.message).toContain("Invoice number");

        await request(http)
          .post(`/orders/${reference}/advance`)
          .send({ invoiceNumber: "99002" })
          .expect(200);

        const after = await request(http).get(`/orders/${reference}`).expect(200);
        expect(after.body.status).toBe("delivered");
        expect(after.body.invoiceNumber).toBe("99002");
        expect(after.body.history.slice(-2).map((event: { action: string }) => event.action)).toEqual([
          "Dispatched",
          "Delivered",
        ]);
      });
    });

    it("refuses a shipment number another order already holds", async () => {
      const reference = await referenceWithStatus("acknowledged");
      const holder = await prisma.order.findFirstOrThrow({
        where: { shipmentNumber: { not: null } },
        select: { shipmentNumber: true },
      });

      const { body } = await request(http)
        .post(`/orders/${reference}/advance`)
        .send({ shipmentNumber: holder.shipmentNumber })
        .expect(409);

      expect(body.error.message).toContain("Shipment number");

      const after = await prisma.order.findUniqueOrThrow({ where: { reference } });
      expect(after.status).toBe("acknowledged");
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

  describe("POST /orders/:reference/reference-numbers", () => {
    it("corrects numbers on an order that is already delivered, one history entry each", async () => {
      const reference = await referenceWithStatus("delivered");

      await restoring(reference, async () => {
        const { body: result } = await request(http)
          .post(`/orders/${reference}/reference-numbers`)
          .send({ soNumber: "SO-99004", invoiceNumber: "99004" })
          .expect(200);
        expect(result).toMatchObject({ soNumber: "SO-99004", invoiceNumber: "99004" });

        const { body } = await request(http).get(`/orders/${reference}`).expect(200);

        expect(body.soNumber).toBe("SO-99004");
        expect(body.invoiceNumber).toBe("99004");
        expect(body.status).toBe("delivered");
        expect(body.history.slice(-2)).toMatchObject([
          { kind: "soNumber", action: "SO number set to SO-99004" },
          { kind: "invoiceNumber", action: "Invoice number set to 99004" },
        ]);
      });
    });

    it("writes nothing when the numbers already match", async () => {
      const reference = await referenceWithStatus("delivered");
      const order = await prisma.order.findUniqueOrThrow({
        where: { reference },
        select: { id: true, soNumber: true },
      });
      const before = await prisma.orderEvent.count({ where: { orderId: order.id } });

      await request(http)
        .post(`/orders/${reference}/reference-numbers`)
        .send({ soNumber: order.soNumber })
        .expect(200);

      expect(await prisma.orderEvent.count({ where: { orderId: order.id } })).toBe(before);
    });

    it("refuses an empty correction and a malformed number", async () => {
      const reference = await referenceWithStatus("delivered");

      await request(http).post(`/orders/${reference}/reference-numbers`).send({}).expect(400);

      const { body } = await request(http)
        .post(`/orders/${reference}/reference-numbers`)
        .send({ shipmentNumber: "SH-1" })
        .expect(400);
      expect(body.error.issues?.[0]?.path).toBe("shipmentNumber");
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

  /**
   * Reducing an order while acknowledging it.
   *
   * These need a stronger restore than `restoring` above: that one puts back
   * the status, the SO number and the events, and a revision also moves line
   * quantities, `withdrawnAt` and all three stored totals. Restoring a subset
   * would leave the seeded order quietly wrong for every test after it,
   * including the round-trip suite that compares it to the fixtures.
   */
  describe("POST /orders/:reference/advance with a revision", () => {
    async function revising<T>(
      reference: string,
      work: (lines: { position: number; quantity: number }[]) => Promise<T>,
    ): Promise<T> {
      const before = await prisma.order.findUniqueOrThrow({
        where: { reference },
        select: {
          id: true,
          status: true,
          soNumber: true,
          subtotalFils: true,
          vatFils: true,
          totalFils: true,
          lines: {
            orderBy: { position: "asc" },
            select: { id: true, position: true, quantity: true, withdrawnAt: true },
          },
        },
      });
      const eventIds = (
        await prisma.orderEvent.findMany({
          where: { orderId: before.id },
          select: { id: true },
        })
      ).map((event) => event.id);

      try {
        return await work(
          before.lines.map((line) => ({
            position: line.position,
            quantity: line.quantity,
          })),
        );
      } finally {
        await prisma.orderEvent.deleteMany({
          where: { orderId: before.id, id: { notIn: eventIds } },
        });
        for (const line of before.lines) {
          await prisma.orderLine.update({
            where: { id: line.id },
            data: { quantity: line.quantity, withdrawnAt: line.withdrawnAt },
          });
        }
        await prisma.order.update({
          where: { id: before.id },
          data: {
            status: before.status,
            soNumber: before.soNumber,
            subtotalFils: before.subtotalFils,
            vatFils: before.vatFils,
            totalFils: before.totalFils,
          },
        });
      }
    }

    /** A placed order with room to reduce one line and keep another. */
    async function reducibleOrder(): Promise<string> {
      const order = await prisma.order.findFirstOrThrow({
        where: { status: "placed", lines: { some: { quantity: { gt: 1 } } } },
        select: { reference: true },
      });

      return order.reference;
    }

    it("reduces a line and rewrites all three stored totals", async () => {
      const reference = await reducibleOrder();

      await revising(reference, async (lines) => {
        const target = lines.find((line) => line.quantity > 1)!;

        await request(http)
          .post(`/orders/${reference}/advance`)
          .send({
            soNumber: "SO-99900",
            revision: {
              lines: [{ position: target.position, quantity: target.quantity - 1 }],
            },
          })
          .expect(200);

        const after = await prisma.order.findUniqueOrThrow({
          where: { reference },
          select: {
            subtotalFils: true,
            vatFils: true,
            totalFils: true,
            lines: {
              where: { withdrawnAt: null },
              select: { quantity: true, unitPriceFils: true },
            },
          },
        });

        // The stored money is what the contract makes of the standing lines.
        // Nothing here recomputes it by hand: that is the whole invariant.
        const expected = orderTotals(after.lines);

        expect(after.subtotalFils).toBe(expected.subtotalFils);
        expect(after.vatFils).toBe(expected.vatFils);
        expect(after.totalFils).toBe(expected.totalFils);
        // Order_totals_consistent, asserted rather than assumed.
        expect(after.totalFils).toBe(after.subtotalFils + after.vatFils);
      });
    });

    it("withdraws a line, and the order stops carrying it", async () => {
      const reference = await reducibleOrder();

      await revising(reference, async (lines) => {
        // Not the only line: emptying an order is refused, and separately.
        if (lines.length < 2) return;
        const target = lines[0]!;

        await request(http)
          .post(`/orders/${reference}/advance`)
          .send({
            soNumber: "SO-99901",
            revision: { lines: [{ position: target.position, quantity: 0 }] },
          })
          .expect(200);

        const { body } = await request(http)
          .get(`/orders/${reference}`)
          .expect(200);

        expect(body.lines).toHaveLength(lines.length - 1);
        expect(
          body.lines.some(
            (line: { position: number }) => line.position === target.position,
          ),
        ).toBe(false);
      });
    });

    it("leaves every frozen column exactly as it was", async () => {
      const reference = await reducibleOrder();

      await revising(reference, async (lines) => {
        const target = lines.find((line) => line.quantity > 1)!;
        const frozen = {
          select: {
            code: true,
            name: true,
            brand: true,
            packing: true,
            unit: true,
            unitPriceFils: true,
          },
        } as const;

        const before = await prisma.orderLine.findFirstOrThrow({
          where: { order: { reference }, position: target.position },
          ...frozen,
        });

        await request(http)
          .post(`/orders/${reference}/advance`)
          .send({
            soNumber: "SO-99902",
            revision: {
              lines: [{ position: target.position, quantity: target.quantity - 1 }],
            },
          })
          .expect(200);

        const after = await prisma.orderLine.findFirstOrThrow({
          where: { order: { reference }, position: target.position },
          ...frozen,
        });

        // A revision moves the quantity. It must not touch the copy of the
        // product the order was priced from.
        expect(after).toEqual(before);
      });
    });

    it("records the change as one event carrying the before and after", async () => {
      const reference = await reducibleOrder();

      await revising(reference, async (lines) => {
        const target = lines.find((line) => line.quantity > 1)!;

        await request(http)
          .post(`/orders/${reference}/advance`)
          .send({
            soNumber: "SO-99903",
            revision: {
              lines: [{ position: target.position, quantity: target.quantity - 1 }],
            },
          })
          .expect(200);

        const { body } = await request(http)
          .get(`/orders/${reference}`)
          .expect(200);

        const event = body.history.at(-1);

        expect(event).toMatchObject({
          kind: "revised",
          action: "Acknowledged with changes",
          by: ACTING.name,
        });

        // The payload is a contract shape, not an opaque blob, and this is
        // what says so.
        const revision = orderRevisionSchema.parse(event.revision);

        expect(revision.lines).toHaveLength(1);
        expect(revision.lines[0]).toMatchObject({
          change: "reduced",
          quantityBefore: target.quantity,
          quantityAfter: target.quantity - 1,
        });
        expect(revision.totalFilsAfter).toBeLessThan(revision.totalFilsBefore);
      });
    });

    it("refuses an increase, because a revision may only reduce", async () => {
      const reference = await reducibleOrder();

      await revising(reference, async (lines) => {
        const target = lines[0]!;

        const { body } = await request(http)
          .post(`/orders/${reference}/advance`)
          .send({
            soNumber: "SO-99904",
            revision: {
              lines: [{ position: target.position, quantity: target.quantity + 1 }],
            },
          })
          .expect(400);

        expect(body.error.message).toMatch(/only be reduced/i);

        // Refused means nothing moved, including the status.
        const after = await prisma.order.findUniqueOrThrow({
          where: { reference },
          select: { status: true },
        });
        expect(after.status).toBe("placed");
      });
    });

    it("refuses to empty an order, because there is nowhere for one to go", async () => {
      const reference = await reducibleOrder();

      await revising(reference, async (lines) => {
        const { body } = await request(http)
          .post(`/orders/${reference}/advance`)
          .send({
            soNumber: "SO-99905",
            revision: {
              lines: lines.map((line) => ({ position: line.position, quantity: 0 })),
            },
          })
          .expect(400);

        expect(body.error.message).toMatch(/cannot be emptied/i);

        const after = await prisma.order.findUniqueOrThrow({
          where: { reference },
          select: { status: true },
        });
        expect(after.status).toBe("placed");
      });
    });

    it("refuses a line this order does not have", async () => {
      const reference = await reducibleOrder();

      const { body } = await request(http)
        .post(`/orders/${reference}/advance`)
        .send({
          soNumber: "SO-99906",
          revision: { lines: [{ position: 999, quantity: 0 }] },
        })
        .expect(400);

      expect(body.error.message).toMatch(/no line 999/i);
    });

    it("refuses to change an order that has already been acknowledged", async () => {
      const reference = await referenceWithStatus("acknowledged");

      const { body } = await request(http)
        .post(`/orders/${reference}/advance`)
        .send({ revision: { lines: [{ position: 0, quantity: 0 }] } })
        .expect(409);

      expect(body.error.message).toMatch(/being acknowledged/i);
    });
  });
});

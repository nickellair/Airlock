import { afterAll, describe, expect, it } from "vitest";
import { orderTotals } from "@app/contracts";
import { inRollback, prisma } from "./prisma-test-client.js";

/**
 * The promises this schema makes, pinned.
 *
 * Every test that writes runs inside a transaction that is rolled back, so the
 * shared seeded database is left exactly as it was found.
 */
afterAll(async () => {
  await prisma.$disconnect();
});

describe("order money", () => {
  it("stored totals equal orderTotals() for every order", async () => {
    // This is the real guarantee behind storing the totals. A change to the
    // rounding rule in @app/contracts fails here rather than quietly making
    // historical totals wrong.
    const orders = await prisma.order.findMany({ include: { lines: true } });
    expect(orders.length).toBeGreaterThan(0);

    for (const order of orders) {
      expect(orderTotals(order.lines), order.reference).toEqual({
        subtotalFils: order.subtotalFils,
        vatFils: order.vatFils,
        totalFils: order.totalFils,
      });
    }
  });

  it("computes VAT once on the subtotal, not per line", async () => {
    // Two lines of 33 fils: rounding each line gives 2 + 2 = 4, but the
    // correct answer is round(66 * 0.05) = 3. Written as a real order so the
    // database path is covered, not just the function.
    await inRollback(async (tx) => {
      const client = await tx.client.findFirstOrThrow();
      const version = await tx.addressVersion.findFirstOrThrow({
        where: { address: { clientId: client.id } },
      });
      const totals = orderTotals([
        { quantity: 1, unitPriceFils: 33 },
        { quantity: 1, unitPriceFils: 33 },
      ]);

      expect(totals.vatFils).toBe(3);

      const order = await tx.order.create({
        data: {
          reference: "AC-999001",
          clientId: client.id,
          addressVersionId: version.id,
          subtotalFils: totals.subtotalFils,
          vatFils: totals.vatFils,
          totalFils: totals.totalFils,
          lines: {
            create: [0, 1].map((position) => ({
              position,
              code: "T",
              name: "Test",
              unit: "piece",
              quantity: 1,
              unitPriceFils: 33,
            })),
          },
        },
      });

      expect(order.vatFils).toBe(3);
    });
  });

  it("refuses an order whose total does not add up", async () => {
    await expect(
      inRollback(async (tx) => {
        const client = await tx.client.findFirstOrThrow();
        const version = await tx.addressVersion.findFirstOrThrow({
          where: { address: { clientId: client.id } },
        });

        return tx.order.create({
          data: {
            reference: "AC-999002",
            clientId: client.id,
            addressVersionId: version.id,
            subtotalFils: 10_000,
            vatFils: 500,
            totalFils: 99_999, // wrong on purpose
          },
        });
      }),
    ).rejects.toThrow();
  });

  it("refuses a line with no quantity", async () => {
    await expect(
      inRollback(async (tx) => {
        const order = await tx.order.findFirstOrThrow();
        return tx.orderLine.create({
          data: {
            orderId: order.id,
            position: 99,
            code: "T",
            name: "Test",
            unit: "piece",
            quantity: 0, // wrong on purpose
            unitPriceFils: 100,
          },
        });
      }),
    ).rejects.toThrow();
  });
});

describe("frozen order lines", () => {
  it("survive a price change to the product and the approved range", async () => {
    // "Changing a price later does not change past orders."
    await inRollback(async (tx) => {
      const order = await tx.order.findFirstOrThrow({
        include: { lines: { orderBy: { position: "asc" } } },
      });
      const line = order.lines[0];
      if (!line?.productId) throw new Error("Need a line linked to a product");

      const before = { ...line };

      await tx.product.update({
        where: { id: line.productId },
        data: { basePriceFils: 1, name: "RENAMED", packing: "CHANGED" },
      });
      await tx.approvedProduct.updateMany({
        where: { productId: line.productId },
        data: { clientPriceFils: 1 },
      });

      const after = await tx.orderLine.findUniqueOrThrow({
        where: { id: line.id },
      });

      expect(after).toEqual(before);

      const reread = await tx.order.findUniqueOrThrow({
        where: { id: order.id },
      });
      expect(reread.totalFils).toBe(order.totalFils);
    });
  });

  it("survive the product being archived, including code and image", async () => {
    // This is why code and imageUrl are frozen beyond what the wiki lists:
    // the order panel displays both, and a removed product must not blank them.
    await inRollback(async (tx) => {
      const line = await tx.orderLine.findFirstOrThrow({
        where: { productId: { not: null } },
      });
      if (!line.productId) throw new Error("Need a linked line");

      await tx.product.update({
        where: { id: line.productId },
        data: { archivedAt: new Date(), status: "inactive" },
      });

      const after = await tx.orderLine.findUniqueOrThrow({
        where: { id: line.id },
      });

      expect(after.code).toBe(line.code);
      expect(after.name).toBe(line.name);
      expect(after.imageUrl).toBe(line.imageUrl);
      // Still renders without consulting the product at all.
      expect(after.code).toBeTruthy();
    });
  });
});

describe("the frozen delivery address", () => {
  it("does not move when the address is edited", async () => {
    // "Delivery address, as it was when the order was placed."
    await inRollback(async (tx) => {
      const order = await tx.order.findFirstOrThrow({
        include: { addressVersion: true },
      });
      const frozen = { ...order.addressVersion };
      if (!order.addressId) throw new Error("Need an order with an address");

      await tx.address.update({
        where: { id: order.addressId },
        data: { label: "MOVED", line: "SOMEWHERE ELSE" },
      });
      // A real edit also appends a version; the order must still point at v1.
      await tx.addressVersion.create({
        data: {
          addressId: order.addressId,
          version: 2,
          change: "updated",
          label: "MOVED",
          line: "SOMEWHERE ELSE",
          changedByName: "Test",
        },
      });

      const reread = await tx.order.findUniqueOrThrow({
        where: { id: order.id },
        include: { addressVersion: true },
      });

      expect(reread.addressVersion).toEqual(frozen);
      expect(reread.addressVersion.label).not.toBe("MOVED");
    });
  });

  it("survives the address being removed, and the order keeps rendering it", async () => {
    await inRollback(async (tx) => {
      const order = await tx.order.findFirstOrThrow({
        include: { addressVersion: true },
      });
      if (!order.addressId) throw new Error("Need an order with an address");

      await tx.address.update({
        where: { id: order.addressId },
        data: { removedAt: new Date() },
      });

      const reread = await tx.order.findUniqueOrThrow({
        where: { id: order.id },
        include: { addressVersion: true },
      });

      // The branch pointer can go; what was delivered to cannot.
      expect(reread.addressVersion.label).toBe(order.addressVersion.label);
    });
  });

  it("cannot be deleted while an order points at it", async () => {
    // onDelete: Restrict is what makes the snapshot provably unkillable.
    await expect(
      inRollback(async (tx) => {
        const order = await tx.order.findFirstOrThrow();
        return tx.addressVersion.delete({
          where: { id: order.addressVersionId },
        });
      }),
    ).rejects.toThrow();
  });

  it("numbers versions densely from 1 and refuses a zeroth", async () => {
    const versions = await prisma.addressVersion.findMany({
      orderBy: [{ addressId: "asc" }, { version: "asc" }],
      select: { addressId: true, version: true },
    });
    expect(versions.length).toBeGreaterThan(0);

    const byAddress = new Map<string, number[]>();
    for (const version of versions) {
      byAddress.set(version.addressId, [
        ...(byAddress.get(version.addressId) ?? []),
        version.version,
      ]);
    }
    for (const [addressId, numbers] of byAddress) {
      expect(numbers, addressId).toEqual(
        Array.from({ length: numbers.length }, (_, index) => index + 1),
      );
    }

    await expect(
      inRollback(async (tx) => {
        const address = await tx.address.findFirstOrThrow();
        return tx.addressVersion.create({
          data: {
            addressId: address.id,
            version: 0, // wrong on purpose
            change: "updated",
            label: "x",
            line: "x",
            changedByName: "Test",
          },
        });
      }),
    ).rejects.toThrow();
  });
});

describe("referential rules", () => {
  it("refuses to delete a client that has orders", async () => {
    // Clients are deactivated, never deleted. Restrict makes a stray delete
    // an error rather than silent data loss.
    await expect(
      inRollback(async (tx) => {
        const order = await tx.order.findFirstOrThrow();
        return tx.client.delete({ where: { id: order.clientId } });
      }),
    ).rejects.toThrow();
  });

  it("keeps order history readable after a staff member is removed", async () => {
    await inRollback(async (tx) => {
      const event = await tx.orderEvent.findFirstOrThrow({
        where: { byStaffId: { not: null } },
      });

      // A leaver made for the purpose. Deleting the seeded administrator
      // would test the fixtures' shape rather than the rule, now that the
      // seed holds one account and it owns every session in the suite.
      const leaver = await tx.staff.create({
        data: {
          name: "Temporary Leaver",
          email: "leaver@example.invalid",
          role: "Operations",
          permissions: ["viewOrders"],
          status: "active",
        },
      });
      await tx.orderEvent.update({
        where: { id: event.id },
        data: { byStaffId: leaver.id, byName: leaver.name },
      });

      await tx.staff.delete({ where: { id: leaver.id } });

      const after = await tx.orderEvent.findUniqueOrThrow({
        where: { id: event.id },
      });

      // The link is gone; the frozen display name is what keeps the history
      // reading "Acknowledged by" whoever did it.
      expect(after.byStaffId).toBeNull();
      expect(after.byName).toBe(leaver.name);
    });
  });

  it("enforces one approved line per client and product", async () => {
    await expect(
      inRollback(async (tx) => {
        const existing = await tx.approvedProduct.findFirstOrThrow();
        return tx.approvedProduct.create({
          data: {
            clientId: existing.clientId,
            productId: existing.productId,
            clientPriceFils: 1,
          },
        });
      }),
    ).rejects.toThrow();
  });

  it("enforces one address label per client", async () => {
    // The delivery-addresses import matches on client code + label.
    await expect(
      inRollback(async (tx) => {
        const existing = await tx.address.findFirstOrThrow();
        return tx.address.create({
          data: {
            clientId: existing.clientId,
            label: existing.label,
            line: "Somewhere else",
          },
        });
      }),
    ).rejects.toThrow();
  });
});

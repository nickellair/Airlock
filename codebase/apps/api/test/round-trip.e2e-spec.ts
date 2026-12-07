import { afterAll, describe, expect, it } from "vitest";
import {
  approvedProductSchema,
  clientSchema,
  orderSchema,
  productSchema,
  staffSchema,
} from "@app/contracts";
import { readFixtures } from "../prisma/seed/fixtures.js";
import { prisma } from "./prisma-test-client.js";

/**
 * Does the seeded data survive the database unchanged?
 *
 * Each entity is read back, mapped to its contract shape, parsed with the same
 * schema the fixture was parsed with, and compared to the fixture. Anything the
 * schema silently drops or defaults shows up here as a difference.
 *
 * Ids are excluded from the comparison on purpose: the database assigns cuids,
 * and fixture ids like C-CPK-001 are only keys within the files.
 */
const fixtures = readFixtures();

afterAll(async () => {
  await prisma.$disconnect();
});

describe("products round-trip", () => {
  it("every product comes back identical", async () => {
    const rows = await prisma.product.findMany();
    expect(rows).toHaveLength(fixtures.products.length);

    const byCode = new Map(rows.map((row) => [row.code, row]));

    for (const fixture of fixtures.products) {
      const row = byCode.get(fixture.code);
      expect(row, `product ${fixture.code} is missing`).toBeDefined();
      if (!row) continue;

      const parsed = productSchema.parse({
        id: fixture.id,
        code: row.code,
        name: row.name,
        brand: row.brand,
        division: row.division,
        category: row.category,
        packing: row.packing,
        unit: row.unit,
        basePriceFils: row.basePriceFils,
        imageUrl: row.imageUrl ?? undefined,
        tag: row.tag ?? undefined,
        moq: row.moq ?? undefined,
        status: row.status,
      });

      expect(parsed).toEqual(fixture);
    }
  });
});

describe("clients round-trip", () => {
  it("every client comes back identical, nested addresses included", async () => {
    const rows = await prisma.client.findMany({
      include: {
        addresses: { where: { removedAt: null }, orderBy: { label: "asc" } },
      },
    });
    expect(rows).toHaveLength(fixtures.clients.length);

    const byCode = new Map(rows.map((row) => [row.code, row]));

    for (const fixture of fixtures.clients) {
      const row = byCode.get(fixture.code);
      expect(row, `client ${fixture.code} is missing`).toBeDefined();
      if (!row) continue;

      // Addresses are compared as a set keyed by label, because their ids are
      // database-assigned and their order is not meaningful.
      const addressesByLabel = new Map(
        row.addresses.map((address) => [
          address.label,
          {
            label: address.label,
            line: address.line,
            area: address.area,
            siteContact: address.siteContact,
            phone: address.phone,
          },
        ]),
      );

      expect(addressesByLabel.size).toBe(fixture.addresses.length);

      for (const expected of fixture.addresses) {
        expect(addressesByLabel.get(expected.label)).toEqual({
          label: expected.label,
          line: expected.line,
          area: expected.area,
          siteContact: expected.siteContact,
          phone: expected.phone,
        });
      }

      const parsed = clientSchema.parse({
        id: fixture.id,
        code: row.code,
        name: row.name,
        contactName: row.contactName,
        email: row.email,
        phone: row.phone,
        paymentTerms: row.paymentTerms,
        creditLimitFils: row.creditLimitFils,
        accountManagerId: fixture.accountManagerId,
        status: row.status,
        addresses: fixture.addresses,
      });

      expect(parsed).toEqual(fixture);
    }
  });
});

describe("staff round-trip", () => {
  it("every staff member comes back identical", async () => {
    const rows = await prisma.staff.findMany();
    expect(rows).toHaveLength(fixtures.staff.length);

    const byEmail = new Map(rows.map((row) => [row.email, row]));

    for (const fixture of fixtures.staff) {
      const row = byEmail.get(fixture.email);
      expect(row, `staff ${fixture.email} is missing`).toBeDefined();
      if (!row) continue;

      const parsed = staffSchema.parse({
        id: fixture.id,
        name: row.name,
        email: row.email,
        role: row.role,
        permissions: row.permissions,
        status: row.status,
        // The one deliberately lossy mapping: the contract's boolean is this
        // column being non-null. Asserted rather than glossed over.
        hasPassword: row.passwordSetAt !== null,
        lastSignInAt: row.lastSignInAt?.toISOString(),
      });

      /**
       * `lastSignInAt` is compared for shape, not for value.
       *
       * It stopped being fixture data when authentication became real: every
       * sign-in writes it, so a developer who opens the panel — or any suite
       * that signs in — would fail this test by using the product correctly.
       * What the seed is still responsible for is that the column is set and
       * is a real timestamp, which is what is checked.
       */
      const { lastSignInAt, ...rest } = parsed;
      const { lastSignInAt: seeded, ...expected } = fixture;

      expect(rest).toEqual(expected);
      expect(typeof seeded).toBe("string");
      expect(Number.isNaN(Date.parse(lastSignInAt ?? ""))).toBe(false);
    }
  });

  it("stores permissions as a set the database constrains", async () => {
    const admin = await prisma.staff.findFirstOrThrow({
      where: { role: "Administrator" },
    });
    expect(admin.permissions).toHaveLength(6);
  });
});

describe("approved range round-trip", () => {
  it("every approved line comes back identical", async () => {
    const rows = await prisma.approvedProduct.findMany({
      include: {
        client: { select: { code: true } },
        product: { select: { code: true } },
      },
    });
    expect(rows).toHaveLength(fixtures.approved.length);

    // Keyed by the business codes. A product's fixture id encodes its code,
    // but a client's no longer does (C-CPK-001 is TST-B-0001), so the
    // client's code comes from its fixture.
    const byKey = new Map(
      rows.map((row) => [`${row.client.code}|${row.product.code}`, row]),
    );
    const clientCodeById = new Map(
      fixtures.clients.map((client) => [client.id, client.code]),
    );

    for (const fixture of fixtures.approved) {
      const productCode = fixture.productId.replace(/^P-/, "");
      const key = `${clientCodeById.get(fixture.clientId)}|${productCode}`;
      const row = byKey.get(key);
      expect(row, `approved line ${key} is missing`).toBeDefined();
      if (!row) continue;

      const parsed = approvedProductSchema.parse({
        clientId: fixture.clientId,
        productId: fixture.productId,
        clientPriceFils: row.clientPriceFils,
        moq: row.moq ?? undefined,
        packing: row.packing ?? undefined,
        unit: row.unit ?? undefined,
      });

      expect(parsed).toEqual(fixture);
    }
  });
});

describe("orders round-trip", () => {
  it("every order comes back identical, with the address rebuilt from its frozen version", async () => {
    const rows = await prisma.order.findMany({
      include: {
        lines: { orderBy: { position: "asc" } },
        events: { orderBy: { at: "asc" } },
        addressVersion: true,
        client: { select: { code: true } },
      },
    });
    expect(rows).toHaveLength(fixtures.orders.length);

    const byReference = new Map(rows.map((row) => [row.reference, row]));

    for (const fixture of fixtures.orders) {
      const row = byReference.get(fixture.reference);
      expect(row, `order ${fixture.reference} is missing`).toBeDefined();
      if (!row) continue;

      // This is the assertion that proves the pointer-to-an-immutable-version
      // strategy is equivalent to the fixture's embedded address copy.
      const rebuiltAddress = {
        id: fixture.addressId,
        label: row.addressVersion.label,
        line: row.addressVersion.line,
        area: row.addressVersion.area,
        siteContact: row.addressVersion.siteContact,
        phone: row.addressVersion.phone,
      };
      expect(rebuiltAddress).toEqual(fixture.address);

      const parsed = orderSchema.parse({
        reference: row.reference,
        status: row.status,
        clientId: fixture.clientId,
        addressId: fixture.addressId,
        address: rebuiltAddress,
        lines: row.lines.map((line, index) => ({
          productId: fixture.lines[index]?.productId,
          name: line.name,
          packing: line.packing,
          unit: line.unit,
          quantity: line.quantity,
          unitPriceFils: line.unitPriceFils,
          brand: line.brand,
        })),
        placedAt: row.placedAt.toISOString(),
        soNumber: row.soNumber ?? undefined,
        shipmentNumber: row.shipmentNumber ?? undefined,
        invoiceNumber: row.invoiceNumber ?? undefined,
        history: row.events.map((event) => ({
          at: event.at.toISOString(),
          by: event.byName,
          action: event.action,
        })),
      });

      // The fixture lines predate the frozen code/image fields, so compare the
      // shared fields and assert the new ones were filled from the product.
      expect(parsed.reference).toBe(fixture.reference);
      expect(parsed.status).toBe(fixture.status);
      expect(parsed.soNumber).toBe(fixture.soNumber);
      expect(parsed.shipmentNumber).toBe(fixture.shipmentNumber);
      expect(parsed.invoiceNumber).toBe(fixture.invoiceNumber);
      expect(parsed.placedAt).toBe(fixture.placedAt);
      expect(parsed.history).toEqual(fixture.history);
      // brand is dropped from both sides: the fixture lines predate it, so
      // there is nothing to compare it against yet.
      expect(parsed.lines.map(({ brand: _brand, ...line }) => line)).toEqual(
        fixture.lines.map(({ brand: _brand, ...line }) => line),
      );

      for (const line of row.lines) {
        expect(line.code, `${row.reference}: a line has no frozen code`).toBeTruthy();
      }
    }
  });
});

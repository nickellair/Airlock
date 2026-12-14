import { orderTotals } from "@app/contracts";
import type { PrismaClient } from "../../src/generated/prisma/client.js";
import type { SeedFixtures } from "./fixtures.js";

/**
 * The seed steps, in dependency order.
 *
 * Two rules hold throughout:
 *
 *  1. **Fixture ids are never written to the database.** Ids like C-CPK-001 and
 *     P-BAKE0003 are the keys *within the fixture files*; the database assigns
 *     cuids. Each step therefore returns a map from fixture id to the real id,
 *     and later steps resolve their references through it.
 *
 *  2. **Every step keys on a natural key**, so running the seed twice assigns
 *     no new ids and changes no row.
 */
export type IdMap = Map<string, string>;

/** Stands in for "when the password was set" on seeded staff. */
const SEED_EPOCH = new Date("2026-01-01T00:00:00.000Z");

export async function seedStaff(
  prisma: PrismaClient,
  fixtures: SeedFixtures,
): Promise<IdMap> {
  const ids: IdMap = new Map();

  for (const member of fixtures.staff) {
    const row = await prisma.staff.upsert({
      where: { email: member.email },
      create: {
        name: member.name,
        email: member.email,
        role: member.role,
        permissions: member.permissions,
        status: member.status,
        // The contract's hasPassword is this column being non-null.
        passwordSetAt: member.hasPassword ? SEED_EPOCH : null,
        lastSignInAt: member.lastSignInAt ? new Date(member.lastSignInAt) : null,
      },
      update: {
        name: member.name,
        role: member.role,
        permissions: member.permissions,
        status: member.status,
        passwordSetAt: member.hasPassword ? SEED_EPOCH : null,
        lastSignInAt: member.lastSignInAt ? new Date(member.lastSignInAt) : null,
      },
    });

    ids.set(member.id, row.id);
  }

  return ids;
}

export async function seedProducts(
  prisma: PrismaClient,
  fixtures: SeedFixtures,
): Promise<IdMap> {
  const ids: IdMap = new Map();

  for (const product of fixtures.products) {
    const fields = {
      name: product.name,
      brand: product.brand,
      division: product.division,
      category: product.category,
      packing: product.packing,
      unit: product.unit,
      basePriceFils: product.basePriceFils,
      imageUrl: product.imageUrl ?? null,
      tag: product.tag ?? null,
      moq: product.moq ?? null,
      status: product.status,
    };

    const row = await prisma.product.upsert({
      where: { code: product.code },
      create: { code: product.code, ...fields },
      update: fields,
    });

    ids.set(product.id, row.id);
  }

  return ids;
}

export async function seedClients(
  prisma: PrismaClient,
  fixtures: SeedFixtures,
  staffIds: IdMap,
): Promise<{ clientIds: IdMap; addressIds: IdMap }> {
  const clientIds: IdMap = new Map();
  const addressIds: IdMap = new Map();

  for (const client of fixtures.clients) {
    const accountManagerId = client.accountManagerId
      ? (staffIds.get(client.accountManagerId) ?? null)
      : null;

    const fields = {
      name: client.name,
      contactName: client.contactName,
      email: client.email,
      phone: client.phone,
      paymentTerms: client.paymentTerms,
      creditLimitFils: client.creditLimitFils,
      accountManagerId,
      status: client.status,
    };

    const row = await prisma.client.upsert({
      where: { code: client.code },
      create: { code: client.code, ...fields },
      update: fields,
    });

    clientIds.set(client.id, row.id);

    for (const address of client.addresses) {
      const addressFields = {
        code: address.code ?? null,
        line: address.line,
        area: address.area,
        siteContact: address.siteContact,
        phone: address.phone,
        removedAt: null,
      };

      const addressRow = await prisma.address.upsert({
        // Keyed on the label, which this change deliberately leaves alone, so
        // a re-seed fills the code in on the row that is already there.
        where: { clientId_label: { clientId: row.id, label: address.label } },
        create: { clientId: row.id, label: address.label, ...addressFields },
        update: addressFields,
      });

      addressIds.set(address.id, addressRow.id);

      // AddressVersion is append-only, so it cannot be upserted. The guard is
      // what keeps the seed idempotent: version 1 is written once, ever.
      const versions = await prisma.addressVersion.count({
        where: { addressId: addressRow.id },
      });

      if (versions === 0) {
        await prisma.addressVersion.create({
          data: {
            addressId: addressRow.id,
            version: 1,
            change: "created",
            label: address.label,
            code: address.code ?? null,
            line: address.line,
            area: address.area,
            siteContact: address.siteContact,
            phone: address.phone,
            changedByName: "Seed",
          },
        });
      }
    }
  }

  return { clientIds, addressIds };
}

export async function seedApprovedProducts(
  prisma: PrismaClient,
  fixtures: SeedFixtures,
  clientIds: IdMap,
  productIds: IdMap,
): Promise<number> {
  let written = 0;

  for (const item of fixtures.approved) {
    const clientId = clientIds.get(item.clientId);
    const productId = productIds.get(item.productId);
    if (!clientId || !productId) continue;

    const fields = {
      clientPriceFils: item.clientPriceFils,
      moq: item.moq ?? null,
      packing: item.packing ?? null,
      unit: item.unit ?? null,
    };

    await prisma.approvedProduct.upsert({
      where: { clientId_productId: { clientId, productId } },
      create: { clientId, productId, ...fields },
      update: fields,
    });

    written += 1;
  }

  return written;
}

export async function seedOrders(
  prisma: PrismaClient,
  fixtures: SeedFixtures,
  maps: { clientIds: IdMap; addressIds: IdMap; productIds: IdMap; staffIds: IdMap },
): Promise<number> {
  let written = 0;

  for (const order of fixtures.orders) {
    // An order is frozen, so re-seeding must never rewrite one. Skip, do not
    // upsert.
    const existing = await prisma.order.findUnique({
      where: { reference: order.reference },
      select: { id: true },
    });
    if (existing) continue;

    const clientId = maps.clientIds.get(order.clientId);
    const addressId = maps.addressIds.get(order.addressId);
    if (!clientId || !addressId) {
      throw new Error(`${order.reference}: client or address did not resolve`);
    }

    // Version 1 is the right snapshot because the pre-flight assertion proved
    // the order's frozen address equals the address as seeded.
    const version = await prisma.addressVersion.findUniqueOrThrow({
      where: { addressId_version: { addressId, version: 1 } },
      select: { id: true },
    });

    // The same function the API will use, so a seeded database is a valid test
    // of the stored-totals invariant.
    const totals = orderTotals(order.lines);

    await prisma.order.create({
      data: {
        reference: order.reference,
        status: order.status,
        clientId,
        addressId,
        addressVersionId: version.id,
        subtotalFils: totals.subtotalFils,
        vatFils: totals.vatFils,
        totalFils: totals.totalFils,
        soNumber: order.soNumber ?? null,
        invoiceNumber: order.invoiceNumber ?? null,
        placedAt: new Date(order.placedAt),
        lines: {
          create: order.lines.map((line, index) => {
            const product = fixtures.products.find(
              (candidate) => candidate.id === line.productId,
            );

            return {
              position: index,
              productId: maps.productIds.get(line.productId) ?? null,
              // The fixture lines predate these fields, so they come from the
              // product as it is today — which is what placing the order would
              // have frozen.
              code: line.code ?? product?.code ?? "UNKNOWN",
              name: line.name,
              brand: line.brand || (product?.brand ?? ""),
              packing: line.packing,
              unit: line.unit,
              imageUrl: line.imageUrl ?? product?.imageUrl ?? null,
              quantity: line.quantity,
              unitPriceFils: line.unitPriceFils,
            };
          }),
        },
        events: {
          create: order.history.map((event) => ({
            at: new Date(event.at),
            action: event.action,
            byName: event.by,
            // The actor is a staff member when the name matches one; "Placed
            // by Copper Pot Kitchen" is the client, who has no Staff row.
            byStaffId:
              fixtures.staff
                .filter((member) => member.name.startsWith(event.by))
                .map((member) => maps.staffIds.get(member.id) ?? null)
                .at(0) ?? null,
          })),
        },
      },
    });

    written += 1;
  }

  return written;
}

/**
 * Acme's contact details (decision log, 11 Dec 2026), the same values the
 * migration copies from the app. Written only when there is no row yet, so a
 * second seed, or a seed over details an Administrator has changed, leaves
 * them alone. After `--reset` the row is gone and these come back.
 */
export async function seedContact(prisma: PrismaClient): Promise<void> {
  const existing = await prisma.acmeContact.findUnique({ where: { id: "acme" } });
  if (existing) return;

  await prisma.$transaction([
    prisma.acmeContact.create({
      data: {
        id: "acme",
        heading: "Acme Foods",
        subheading: "Customer Service & Orders Desk",
        hours: "Sunday to Friday, 8:00 AM to 6:00 PM",
        office: "Dubai Investment Park, Dubai, UAE",
      },
    }),
    prisma.contactPoint.deleteMany(),
    prisma.contactPoint.createMany({
      data: [
        { kind: "phone", label: "Main line", value: "+971 4 555 0101", position: 0 },
        { kind: "whatsapp", label: "Orders desk", value: "+971 50 555 0100", position: 1 },
        { kind: "email", label: "Orders", value: "orders@acmefoods.example", position: 2 },
      ],
    }),
  ]);
}

import { z } from "zod";
import {
  orderStatusSchema,
  type ExportKind,
  type OrderStatus,
  type Permission,
} from "@app/contracts";
import type { PrismaService } from "../prisma/prisma.service.js";
import { addressesImporter } from "../imports/kinds/addresses.importer.js";
import { approvedImporter } from "../imports/kinds/approved.importer.js";
import { clientsImporter } from "../imports/kinds/clients.importer.js";
import { ordersImporter } from "../imports/kinds/orders.importer.js";
import { productsImporter } from "../imports/kinds/products.importer.js";
import {
  aedNumber,
  readableDate,
  readableDateTime,
  type Cell,
} from "./sheet-writer.js";
import { divisionAccessOf, type DivisionScope } from "../common/staff/division-access.js";

/**
 * The screen filters an export repeats for `scope=view`.
 *
 * Statuses are parsed into their own enums rather than carried as strings,
 * because they end up in a Prisma `where` against a Postgres enum: a value
 * the enum does not have is not a filter that matches nothing, it is a query
 * the database refuses. The list screens already drop a filter they cannot
 * read — see list-query.ts — and an export of "this view" has to agree with
 * the view it claims to be.
 */
export interface ExportFilters {
  q?: string;
  recordStatus?: "active" | "inactive";
  orderStatus?: OrderStatus;
  division?: string;
  category?: string;
}

/** Lenient like the list queries: a value we cannot read is no filter. */
const text = z.string().trim().max(120).optional().catch(undefined);

export const exportFiltersSchema = z
  .object({
    q: text,
    division: text,
    category: text,
    status: z.string().trim().optional().catch(undefined),
  })
  .transform((raw) => ({
    q: raw.q,
    division: raw.division,
    category: raw.category,
    recordStatus: z
      .enum(["active", "inactive"])
      .optional()
      .catch(undefined)
      .parse(raw.status),
    orderStatus: orderStatusSchema.optional().catch(undefined).parse(raw.status),
  }));

export interface Exporter {
  kind: ExportKind;
  /** Goes into the file name: airlock-<stem>-2026-10-11.xlsx */
  stem: string;
  sheetName: string;
  permission: Permission;
  header: string[];
  /**
   * `within` is the reader's division access (division-access.ts). Only the
   * catalogue exports read it; the rest ignore the third argument.
   */
  rows(prisma: PrismaService, filters: ExportFilters, within: DivisionScope): Promise<Cell[][]>;
}

/** The filter the list screens use, so "this view" means the same thing. */
const like = (q?: string) =>
  q?.trim() ? ({ contains: q.trim(), mode: "insensitive" } as const) : undefined;

export const EXPORTERS: Record<ExportKind, Exporter> = {
  products: {
    kind: "products",
    stem: "products",
    sheetName: "Products",
    permission: "manageProducts",
    header: productsImporter.template.header,
    async rows(prisma, filters, within) {
      const search = like(filters.q);
      const products = await prisma.product.findMany({
        where: {
          archivedAt: null,
          ...(within.division ? { AND: [within] } : {}),
          ...(filters.division ? { division: filters.division } : {}),
          ...(filters.category ? { category: filters.category } : {}),
          ...(filters.recordStatus ? { status: filters.recordStatus } : {}),
          ...(search ? { OR: [{ name: search }, { code: search }] } : {}),
        },
        orderBy: { code: "asc" },
      });

      return products.map((product) => [
        product.code,
        product.name,
        product.division,
        product.category,
        product.packing,
        product.unit,
        aedNumber(product.basePriceFils),
        product.moq ?? "",
        product.status,
      ]);
    },
  },

  clients: {
    kind: "clients",
    stem: "clients",
    sheetName: "Clients",
    permission: "manageClients",
    // The credit limit rides along as a column the import ignores, like the
    // totals on the order book: it is set by an Administrator in the panel
    // and must not arrive through a manageClients import (27 Nov 2026 D7).
    header: [...clientsImporter.template.header, "Credit limit (AED)"],
    async rows(prisma, filters) {
      const search = like(filters.q);
      const clients = await prisma.client.findMany({
        where: {
          ...(filters.recordStatus ? { status: filters.recordStatus } : {}),
          ...(search
            ? { OR: [{ name: search }, { code: search }, { email: search }] }
            : {}),
        },
        orderBy: { name: "asc" },
        include: { accountManager: { select: { email: true } } },
      });

      return clients.map((client) => [
        client.code,
        client.name,
        client.contactName,
        client.email,
        client.phone,
        client.paymentTerms,
        client.accountManager?.email ?? "",
        client.status,
        client.creditLimitFils === null ? "" : aedNumber(client.creditLimitFils),
      ]);
    },
  },

  addresses: {
    kind: "addresses",
    stem: "delivery-addresses",
    sheetName: "Delivery addresses",
    permission: "manageClients",
    header: addressesImporter.template.header,
    async rows(prisma, filters) {
      const search = like(filters.q);
      const addresses = await prisma.address.findMany({
        where: {
          removedAt: null,
          ...(search ? { client: { OR: [{ name: search }, { code: search }] } } : {}),
        },
        orderBy: [{ client: { code: "asc" } }, { createdAt: "asc" }],
        include: { client: { select: { code: true } } },
      });

      return addresses.map((address) => [
        address.client.code,
        address.label,
        // The header comes from the importer's template, so this list has to
        // move with it. A round-trip test fails the build when it does not.
        address.code ?? "",
        address.line,
        address.area,
        address.siteContact,
        address.phone,
      ]);
    },
  },

  approvedProducts: {
    kind: "approvedProducts",
    stem: "approved-products",
    sheetName: "Approved products",
    permission: "managePricing",
    header: approvedImporter.template.header,
    async rows(prisma, filters, within) {
      const search = like(filters.q);
      const approved = await prisma.approvedProduct.findMany({
        where: {
          ...(within.division ? { product: within } : {}),
          ...(search
            ? {
                OR: [
                  { client: { OR: [{ name: search }, { code: search }] } },
                  { product: { OR: [{ name: search }, { code: search }] } },
                ],
              }
            : {}),
        },
        orderBy: [{ client: { code: "asc" } }, { product: { code: "asc" } }],
        include: {
          client: { select: { code: true } },
          product: { select: { code: true, packing: true, unit: true } },
        },
      });

      return approved.map((row) => [
        row.client.code,
        row.product.code,
        aedNumber(row.clientPriceFils),
        row.moq ?? "",
        // The client's own override when there is one, otherwise the
        // product's, so a re-import reads back the same value it wrote.
        row.packing ?? row.product.packing,
        row.unit ?? row.product.unit,
      ]);
    },
  },

  /**
   * One row per order.
   *
   * Wider than the orders import template, which reads only the reference and
   * the SO number. The extra columns are there to be read by a person; the
   * importer ignores what it does not recognise.
   */
  orders: {
    kind: "orders",
    stem: "orders",
    sheetName: "Orders",
    permission: "viewOrders",
    header: [
      ...ordersImporter.template.header,
      "Client", "Branch", "Status", "Placed", "Items", "Subtotal", "VAT", "Total",
    ],
    async rows(prisma, filters) {
      const search = like(filters.q);
      const orders = await prisma.order.findMany({
        where: {
          ...(filters.orderStatus ? { status: filters.orderStatus } : {}),
          ...(search
            ? {
                OR: [
                  { reference: search },
                  { soNumber: search },
                  { shipmentNumber: search },
                  { invoiceNumber: search },
                  { client: { name: search } },
                ],
              }
            : {}),
        },
        orderBy: { placedAt: "desc" },
        include: {
          client: { select: { name: true } },
          addressVersion: { select: { label: true } },
          _count: { select: { lines: { where: { withdrawnAt: null } } } },
        },
      });

      return orders.map((order) => [
        order.reference,
        order.soNumber ?? "",
        order.shipmentNumber ?? "",
        order.invoiceNumber ?? "",
        order.client.name,
        order.addressVersion.label,
        order.status,
        readableDate(order.placedAt),
        order._count.lines,
        aedNumber(order.subtotalFils),
        aedNumber(order.vatFils),
        aedNumber(order.totalFils),
      ]);
    },
  },

  /** One row per item, which is the other shape the spec offers. */
  orderItems: {
    kind: "orderItems",
    stem: "order-items",
    sheetName: "Order items",
    permission: "viewOrders",
    header: [
      "Order reference", "SO number", "Shipment number", "Invoice number",
      "Client", "Status", "Placed",
      "Product code", "Product", "Packing", "Unit", "Quantity",
      "Unit price", "Line total",
    ],
    async rows(prisma, filters) {
      const search = like(filters.q);
      const lines = await prisma.orderLine.findMany({
        /**
         * Withdrawn lines are excluded, and that is what makes this export
         * uploadable: decision D2 requires the orders CSV to be ready for Acme's
         * ERP, so it has to say what Acme is actually shipping rather than what
         * the customer first asked for. The withdrawal itself is on the
         * order's history.
         */
        where: {
          withdrawnAt: null,
          ...(search
            ? {
                order: {
                  OR: [
                    { reference: search },
                    { soNumber: search },
                    { shipmentNumber: search },
                    { invoiceNumber: search },
                    { client: { name: search } },
                  ],
                },
              }
            : {}),
        },
        orderBy: [{ order: { placedAt: "desc" } }, { position: "asc" }],
        include: {
          order: {
            select: {
              reference: true, soNumber: true, shipmentNumber: true,
              invoiceNumber: true, status: true, placedAt: true,
              client: { select: { name: true } },
            },
          },
        },
      });

      return lines.map((line) => [
        line.order.reference,
        line.order.soNumber ?? "",
        line.order.shipmentNumber ?? "",
        line.order.invoiceNumber ?? "",
        line.order.client.name,
        line.order.status,
        readableDate(line.order.placedAt),
        line.code,
        line.name,
        line.packing,
        line.unit,
        line.quantity,
        aedNumber(line.unitPriceFils),
        aedNumber(line.quantity * line.unitPriceFils),
      ]);
    },
  },

  /** Export only: there is no Users import, and the spec does not offer one. */
  /**
   * The sign-in history, across everybody.
   *
   * Export-only: the spec's table leaves the import column empty, and a
   * history you can write to is not a history. The columns are therefore
   * not an importer's — this is the one exporter with no round trip to
   * hold, which is why it names its own.
   */
  signIns: {
    kind: "signIns",
    stem: "sign-in-history",
    sheetName: "Sign-in history",
    permission: "manageUsers",
    header: [
      "When", "Name", "Email", "Method", "Result",
      "Device", "Location", "IP",
    ],
    async rows(prisma, filters) {
      const search = like(filters.q);
      const events = await prisma.signInEvent.findMany({
        where: search ? { email: search } : {},
        orderBy: { at: "desc" },
        // A history grows without limit; an export of it has to stop
        // somewhere, and the most recent is what anyone is looking for.
        take: 5_000,
        include: {
          staff: { select: { name: true } },
          client: { select: { name: true } },
        },
      });

      return events.map((event) => [
        readableDateTime(event.at),
        event.staff?.name ?? event.client?.name ?? "",
        event.email,
        event.method,
        event.succeeded ? "Signed in" : `Failed — ${event.reason}`,
        event.device,
        event.location,
        event.ip,
      ]);
    },
  },

  users: {
    kind: "users",
    stem: "users",
    sheetName: "Users",
    permission: "manageUsers",
    header: ["Name", "Email", "Role", "Permissions", "Divisions", "Status", "Last sign-in"],
    async rows(prisma, filters) {
      const search = like(filters.q);
      const staff = await prisma.staff.findMany({
        where: search ? { OR: [{ name: search }, { email: search }] } : {},
        orderBy: { name: "asc" },
      });

      return staff.map((member) => [
        member.name,
        member.email,
        member.role,
        member.permissions.join(", "),
        divisionAccessOf(member)?.join(", ") ?? "All",
        member.status,
        readableDate(member.lastSignInAt),
      ]);
    },
  },
};

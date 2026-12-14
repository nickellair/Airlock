import { Inject, Injectable, Scope as InjectionScope } from "@nestjs/common";
import { statedMinimum } from "@app/contracts";
import type {
  Address,
  ClientProductRow,
  ClientProfile,
  AcmeContact,
  Order,
  OrderEvent,
  ProductTag,
} from "@app/contracts";
import { toHistory } from "../orders/order-history.js";
import { CLIENT_PRISMA } from "../common/scope/scope.module.js";
import { readAcmeContact } from "../contact/contact-read.js";
import type { ScopedPrismaClient } from "../common/scope/scoped-prisma.js";

/**
 * Every read the customer app makes.
 *
 * Injects CLIENT_PRISMA and never PrismaService, which is the whole point:
 * the scope filter is merged into each query by construction, so a missing
 * `clientId` here narrows nothing and leaks nothing. There is deliberately no
 * clientId parameter on any method below. If one appears, something has gone
 * wrong.
 *
 * REQUEST scoped, because CLIENT_PRISMA is: it is built per request from the
 * scope ClientGuard put there.
 */
@Injectable({ scope: InjectionScope.REQUEST })
export class MeRepository {
  constructor(@Inject(CLIENT_PRISMA) private readonly prisma: ScopedPrismaClient) {}

  /**
   * The client's whole approved range.
   *
   * Unpaginated on purpose. The customer app groups the catalogue by category
   * and filters it on the device, and a real range is a few hundred rows, so
   * paging it would cost a round trip per scroll and buy nothing.
   */
  async products(): Promise<ClientProductRow[]> {
    const rows = await this.prisma.approvedProduct.findMany({
      orderBy: { product: { name: "asc" } },
      include: { product: true },
    });

    return rows.map(toClientProductRow);
  }

  /**
   * The client's own commercial terms: payment terms, account manager and
   * credit limit (decision log, 27 Nov 2026 D7). What the Account tab shows
   * under the profile card. The scope narrows `client` to the one row, so
   * findFirst is the whole lookup.
   */
  async profile(): Promise<ClientProfile> {
    const row = await this.prisma.client.findFirst({
      select: {
        paymentTerms: true,
        creditLimitFils: true,
        accountManager: { select: { name: true } },
      },
    });

    return {
      paymentTerms: row?.paymentTerms ?? "",
      ...(row?.accountManager ? { accountManagerName: row.accountManager.name } : {}),
      creditLimitFils: row?.creditLimitFils ?? null,
    };
  }

  /**
   * Acme's contact details, the same for every client (decision log, 11 Dec
   * 2026 D1). Read through the client scope, where both tables are
   * CLIENT_READABLE, and without who saved them.
   */
  async contact(): Promise<AcmeContact> {
    return readAcmeContact(this.prisma, { forStaff: false });
  }

  /**
   * The ids of the client's favourite products, most recently marked first.
   *
   * Every one kept, including any that have since left the range. The app
   * shows the ones it also has in /me/products, so a product that returns
   * to the range comes back as a favourite without anyone marking it again.
   */
  async favourites(): Promise<string[]> {
    const rows = await this.prisma.clientFavourite.findMany({
      orderBy: { createdAt: "desc" },
      select: { productId: true },
    });

    return rows.map((row) => row.productId);
  }

  /** The client's delivery addresses. Removed ones are not offered. */
  async addresses(): Promise<Address[]> {
    const rows = await this.prisma.address.findMany({
      where: { removedAt: null },
      orderBy: { label: "asc" },
    });

    return rows.map(toAddress);
  }

  /** The client's orders, newest first. */
  async orders(): Promise<Order[]> {
    const rows = await this.prisma.order.findMany({
      orderBy: { placedAt: "desc" },
      include: ORDER_INCLUDE,
    });

    return rows.map(toOrder);
  }

  /**
   * One order by its reference.
   *
   * findFirst rather than findUnique, and not a style choice: the scoped
   * client refuses findUnique outright, because its `where` takes only unique
   * fields and so cannot carry a scope filter. Another client's reference
   * therefore returns null here rather than their order.
   */
  async order(reference: string): Promise<Order | null> {
    const row = await this.prisma.order.findFirst({
      where: { reference },
      include: ORDER_INCLUDE,
    });

    return row ? toOrder(row) : null;
  }
}

const TAGS: ReadonlySet<string> = new Set([
  "Best seller",
  "Premium",
  "Chef's pick",
  "New",
]);

function asTag(tag: string | null): ProductTag | undefined {
  return tag && TAGS.has(tag) ? (tag as ProductTag) : undefined;
}

/**
 * One approved line, as the customer app and the assistant are shown it.
 *
 * The customer app and the assistant's lookups both build their rows here.
 * Both run on the client-scoped client, so sharing the mapping shares nothing
 * that the scope boundary protects.
 */
export function toClientProductRow(row: {
  productId: string;
  clientPriceFils: number;
  packing: string | null;
  unit: string | null;
  moq: number | null;
  product: {
    code: string;
    name: string;
    brand: string;
    division: string;
    category: string;
    packing: string;
    unit: string;
    basePriceFils: number;
    imageUrl: string | null;
    tag: string | null;
    moq: number | null;
  };
}): ClientProductRow {
  return {
    productId: row.productId,
    code: row.product.code,
    name: row.product.name,
    // The client's override wins when set: Acme's sheets sometimes carry a
    // different packing, unit or minimum for one client.
    packing: row.packing ?? row.product.packing,
    unit: row.unit ?? row.product.unit,
    imageUrl: row.product.imageUrl ?? undefined,
    basePriceFils: row.product.basePriceFils,
    clientPriceFils: row.clientPriceFils,
    moq: statedMinimum(row.moq, row.product.moq),
    isCustomPrice: row.clientPriceFils !== row.product.basePriceFils,
    division: row.product.division,
    category: row.product.category,
    brand: row.product.brand,
    // Stored as free text rather than an enum column, so this is the one
    // field that could hold something outside the union. Treated as absent
    // instead of trusted, because a bad tag would render as a badge.
    tag: asTag(row.product.tag),
  };
}

/**
 * The same mapping OrdersRepository.get uses.
 *
 * Kept separate rather than shared because that one reads through the
 * unscoped client for staff. Sharing the query would mean sharing the client
 * it runs on, which is exactly what the scope boundary exists to prevent.
 */

/** One delivery address, as a client is shown it. */
export function toAddress(row: {
  id: string;
  label: string;
  line: string;
  area: string;
  siteContact: string;
  phone: string;
}): Address {
  return {
    id: row.id,
    label: row.label,
    line: row.line,
    area: row.area,
    siteContact: row.siteContact,
    phone: row.phone,
  };
}

/**
 * What an order has to be read with for toOrder to map it.
 *
 * One definition, because toOrder depends on exactly this shape: a line Acme
 * withdrew is left out here, and a copy that forgot to would show a client a
 * line that is no longer on their order.
 */
export const ORDER_INCLUDE = {
  lines: { where: { withdrawnAt: null }, orderBy: { position: "asc" } },
  events: { orderBy: { at: "asc" } },
  addressVersion: true,
} as const;

export function toOrder(row: {
  reference: string;
  status: Order["status"];
  clientId: string;
  addressId: string | null;
  placedAt: Date;
  soNumber: string | null;
  addressVersion: {
    addressId: string;
    label: string;
    line: string;
    area: string;
    siteContact: string;
    phone: string;
  };
  lines: {
    productId: string | null;
    position: number;
    code: string;
    name: string;
    brand: string;
    packing: string;
    unit: string;
    imageUrl: string | null;
    quantity: number;
    unitPriceFils: number;
  }[];
  events: {
    at: Date;
    byName: string;
    action: string;
    kind: OrderEvent["kind"];
    detail: unknown;
  }[];
}): Order {
  return {
    reference: row.reference,
    status: row.status,
    clientId: row.clientId,
    addressId: row.addressId ?? row.addressVersion.addressId,
    address: {
      id: row.addressVersion.addressId,
      label: row.addressVersion.label,
      line: row.addressVersion.line,
      area: row.addressVersion.area,
      siteContact: row.addressVersion.siteContact,
      phone: row.addressVersion.phone,
    },
    lines: row.lines.map((line) => ({
      productId: line.productId ?? "",
      position: line.position,
      code: line.code,
      name: line.name,
      brand: line.brand,
      packing: line.packing,
      unit: line.unit,
      imageUrl: line.imageUrl ?? undefined,
      quantity: line.quantity,
      unitPriceFils: line.unitPriceFils,
    })),
    placedAt: row.placedAt.toISOString(),
    // The SO number is the one reference number a client sees. The invoice
    // number is Acme-internal (27 Nov 2026 D4) and is left out here on purpose,
    // so the customer API never carries it.
    soNumber: row.soNumber ?? undefined,
    history: toHistory(row.events),
  };
}

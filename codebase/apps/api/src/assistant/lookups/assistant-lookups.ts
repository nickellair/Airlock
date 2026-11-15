import type { Address, ClientProductRow } from "@app/contracts";
import { contains } from "../../common/paging.js";
import type { ScopedPrismaClient } from "../../common/scope/scoped-prisma.js";
import { toClientProductRow, toOrder } from "../../me/me.repository.js";
import { toAssistantOrder, type AssistantOrderView } from "./order-view.js";

/** The most queries one product search answers. */
export const MAX_SEARCH_QUERIES = 6;

/** The most products one query returns. More than this is a browse, not an answer. */
export const MAX_PRODUCTS_PER_QUERY = 8;

/** How many past orders the assistant is shown. */
export const MAX_ORDERS_LISTED = 10;

export interface ProductSearchGroup {
  query: string;
  products: ClientProductRow[];
  /** True when there were more matches than were returned. */
  more: boolean;
}

export interface AccountBasics {
  paymentTerms?: string;
  accountManagerName?: string;
}

/**
 * Only products a client could actually place an order for.
 *
 * Order placement refuses an inactive or archived product, so a lookup that
 * returned one would have the assistant offer a line that is then refused.
 */
const ORDERABLE = { status: "active", archivedAt: null } as const;

/**
 * Everything the Acme Assistant can look up.
 *
 * This is the whole of the language model's reach into the database. It asks
 * for one of these by name; it never writes a query. Each method runs on the
 * client-scoped Prisma client, which merges the caller's client into every
 * read, so there is deliberately no client id anywhere below and nothing a
 * model says can choose whose data comes back.
 *
 * Read-only, like everything in client scope. Nothing here places, changes or
 * holds an order.
 */
export class AssistantLookups {
  constructor(private readonly prisma: ScopedPrismaClient) {}

  /**
   * Searches the client's approved range.
   *
   * Several queries are answered in one call because the model asks for one
   * lookup at a time, and "add chicken, rice and oil" would otherwise spend
   * three of them before a cart could be proposed.
   *
   * A query is split into words and every word has to match something:
   * the name, code, brand, category or division. That is what lets "anything
   * canned?" find a category whose word is in no product name, and "stock
   * powder knorr" find a name written the other way round. It is still an
   * exact lookup. A product that matches nothing is not on the list, and
   * saying so is true.
   */
  async searchProducts(queries: readonly string[]): Promise<ProductSearchGroup[]> {
    return Promise.all(
      queries.slice(0, MAX_SEARCH_QUERIES).map(async (query) => {
        const words = query.trim().split(/\s+/).filter(Boolean);

        if (words.length === 0) return { query, products: [], more: false };

        const rows = await this.prisma.approvedProduct.findMany({
          where: {
            product: {
              ...ORDERABLE,
              AND: words.map((word) => ({
                OR: [
                  { name: contains(word) },
                  { code: contains(word) },
                  { brand: contains(word) },
                  { category: contains(word) },
                  { division: contains(word) },
                ],
              })),
            },
          },
          orderBy: { product: { name: "asc" } },
          include: { product: true },
          take: MAX_PRODUCTS_PER_QUERY + 1,
        });

        return {
          query,
          products: rows.slice(0, MAX_PRODUCTS_PER_QUERY).map(toClientProductRow),
          more: rows.length > MAX_PRODUCTS_PER_QUERY,
        };
      }),
    );
  }

  /**
   * The products behind a list of ids, for the ones the client can order.
   *
   * Ids reach the assistant from a device: the cart on the phone, and the
   * cards an earlier reply showed. An id that is not on this client's range,
   * or is no longer orderable, simply does not come back.
   */
  async productsById(productIds: readonly string[]): Promise<ClientProductRow[]> {
    if (productIds.length === 0) return [];

    const rows = await this.prisma.approvedProduct.findMany({
      where: { productId: { in: [...productIds] }, product: ORDERABLE },
      orderBy: { product: { name: "asc" } },
      include: { product: true },
    });

    return rows.map(toClientProductRow);
  }

  /** The client's delivery addresses. Removed ones are not offered. */
  async addresses(): Promise<Address[]> {
    const rows = await this.prisma.address.findMany({
      where: { removedAt: null },
      orderBy: { label: "asc" },
    });

    return rows.map((row) => ({
      id: row.id,
      label: row.label,
      line: row.line,
      area: row.area,
      siteContact: row.siteContact,
      phone: row.phone,
    }));
  }

  /** The client's most recent orders, newest first. */
  async orders(): Promise<AssistantOrderView[]> {
    const rows = await this.prisma.order.findMany({
      orderBy: { placedAt: "desc" },
      include: ORDER_INCLUDE,
      take: MAX_ORDERS_LISTED,
    });

    return rows.map((row) => toAssistantOrder(toOrder(row)));
  }

  /**
   * One order by its reference, or null.
   *
   * Another client's reference is null too, and indistinguishable from one
   * that does not exist, which is the answer wanted either way.
   */
  async order(reference: string): Promise<AssistantOrderView | null> {
    const row = await this.prisma.order.findFirst({
      where: { reference },
      include: ORDER_INCLUDE,
    });

    return row ? toAssistantOrder(toOrder(row)) : null;
  }

  /**
   * What the client record holds about the account, and no more.
   *
   * Delivery cut-off times and Acme's contact details are not stored anywhere
   * in the API, so they are not here: the assistant points to the Contact
   * screen for those and does not answer from memory.
   */
  async account(): Promise<AccountBasics> {
    const client = await this.prisma.client.findFirst({
      select: {
        paymentTerms: true,
        accountManager: { select: { name: true } },
      },
    });

    return {
      ...(client?.paymentTerms ? { paymentTerms: client.paymentTerms } : {}),
      ...(client?.accountManager
        ? { accountManagerName: client.accountManager.name }
        : {}),
    };
  }
}

const ORDER_INCLUDE = {
  lines: { where: { withdrawnAt: null }, orderBy: { position: "asc" } },
  events: { orderBy: { at: "asc" } },
  addressVersion: true,
} as const;

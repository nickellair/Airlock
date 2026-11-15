import type { Address, ClientProductRow } from "@app/contracts";
import { contains } from "../../common/paging.js";
import type { ScopedPrismaClient } from "../../common/scope/scoped-prisma.js";
import {
  ORDER_INCLUDE,
  toAddress,
  toClientProductRow,
  toOrder,
} from "../../me/me.repository.js";
import { toAssistantOrder, type AssistantOrderView } from "./order-view.js";
import type { PastOrderLine } from "./propose-cart.js";

export const MAX_SEARCH_QUERIES = 6;

/** The most products one query returns. More than this is a browse, not an answer. */
export const MAX_PRODUCTS_PER_QUERY = 8;

export const MAX_ORDERS_LISTED = 10;

export interface ProductSearchGroup {
  query: string;
  products: ClientProductRow[];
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
 * Words that belong to the question and not to the product.
 *
 * Every word of a query has to match something, so "anything canned?" would
 * find nothing if "anything" were treated as part of a product's name. Kept
 * short and to words no product, brand or category is named with.
 */
const FILLER_WORDS: ReadonlySet<string> = new Set([
  "a", "an", "the", "any", "anything", "some", "something", "my", "your",
  "do", "you", "have", "got", "is", "are", "there", "in", "of", "for", "with",
  "and", "or", "please",
]);

/**
 * The words of a query that a product has to match.
 *
 * Split on anything that is not a letter or a digit, so the comma in
 * "capers, rice" and the question mark in "canned?" do not become part of a
 * word and stop it matching. A code such as PNS-0003 becomes two words that
 * both match the code, which finds the same product.
 */
export function searchWords(query: string): string[] {
  return query
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word && !FILLER_WORDS.has(word.toLowerCase()));
}

/**
 * An order reference as it is stored, from however it was typed.
 *
 * A client writes "841205", "ac-841205" or "order Acme 841205", and the model
 * passes that through. A reference is AC- and six digits, so six digits
 * anywhere in the text are enough to know which one is meant. Anything else
 * is left as it is and simply will not be found.
 */
export function normaliseOrderReference(typed: string): string {
  const digits = /(?<!\d)\d{6}(?!\d)/.exec(typed)?.[0];
  return digits ? `AC-${digits}` : typed.trim();
}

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
   * A query is reduced to its words (see searchWords) and every word has to
   * match something: the name, code, brand, category or division. That is
   * what lets "anything canned?" find a category whose word is in no product
   * name, and "stock powder knorr" find a name written the other way round.
   * It is still an exact lookup. A product that matches nothing is not on the
   * list, and saying so is true.
   */
  async searchProducts(queries: readonly string[]): Promise<ProductSearchGroup[]> {
    return Promise.all(
      queries.slice(0, MAX_SEARCH_QUERIES).map(async (query) => {
        const words = searchWords(query);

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

  /** Removed addresses are not offered. */
  async addresses(): Promise<Address[]> {
    const rows = await this.prisma.address.findMany({
      where: { removedAt: null },
      orderBy: { label: "asc" },
    });

    return rows.map(toAddress);
  }

  /** Newest first. */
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
   * that does not exist, which is the answer wanted either way. The reference
   * is read leniently (see normaliseOrderReference), which changes how it is
   * spelled and never whose orders are searched.
   */
  async order(reference: string): Promise<AssistantOrderView | null> {
    const row = await this.prisma.order.findFirst({
      where: { reference: normaliseOrderReference(reference) },
      include: ORDER_INCLUDE,
    });

    return row ? toAssistantOrder(toOrder(row)) : null;
  }

  /**
   * What recent orders held, newest first, for "the same again".
   *
   * Lines Acme withdrew are not included: a reorder repeats what was supplied.
   */
  async recentOrderLines(limit: number): Promise<PastOrderLine[][]> {
    const rows = await this.prisma.order.findMany({
      orderBy: { placedAt: "desc" },
      include: ORDER_INCLUDE,
      take: limit,
    });

    return rows.map((row) => pastLines(row.lines));
  }

  /** What one order held, or null when the client has no such order. */
  async orderLines(reference: string): Promise<PastOrderLine[] | null> {
    const row = await this.prisma.order.findFirst({
      where: { reference: normaliseOrderReference(reference) },
      include: ORDER_INCLUDE,
    });

    return row ? pastLines(row.lines) : null;
  }

  /** Who the assistant is talking to, by the name and code Acme knows them by. */
  async client(): Promise<{ name: string; code: string } | null> {
    return this.prisma.client.findFirst({ select: { name: true, code: true } });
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

function pastLines(
  lines: readonly { productId: string | null; name: string; quantity: number }[],
): PastOrderLine[] {
  return lines.map((line) => ({
    productId: line.productId ?? "",
    name: line.name,
    quantity: line.quantity,
  }));
}

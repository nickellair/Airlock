import type { Address, ClientProductRow, AcmeContact } from "@app/contracts";
import { readAcmeContact } from "../../contact/contact-read.js";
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

/**
 * The most products one category returns when the client browses. The same
 * as the most cards one reply can show, so every product returned can be.
 */
export const MAX_PRODUCTS_PER_CATEGORY = 16;

/**
 * How many products the closest-match search ranks. Enough that the best
 * matches are among them for any one client's range.
 */
const CLOSEST_CANDIDATES = 60;

export const MAX_ORDERS_LISTED = 10;

export interface ProductSearchGroup {
  query: string;
  products: ClientProductRow[];
  more: boolean;
  /**
   * False when no product matched every word of the query, and the products
   * are the closest ones instead: those that match the most words. The item
   * asked for is then not on the list, and these are what is nearest to it.
   */
  exact: boolean;
}

export interface CategoryProducts {
  products: ClientProductRow[];
  more: boolean;
}

export interface AccountBasics {
  paymentTerms?: string;
  accountManagerName?: string;
  /** In fils, when Acme has set one (decision log, 27 Nov 2026 D7). */
  creditLimitFils?: number;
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
  "and", "or", "please", "i", "me", "want", "need", "show", "can", "get",
]);

/**
 * Other words Acme's clients use for the same product.
 *
 * Product names come from Acme's own catalogue, which mixes English with the
 * words its kitchens use: a client asking for flour has to find "ATTA" and
 * "MAIDA". Each group is searched as one word. Keep every entry at least four
 * letters long, because a search matches inside words and a short one would
 * match too much.
 */
const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ["flour", "maida", "atta"],
  ["chickpea", "chana", "kabuli", "garbanzo"],
  ["yogurt", "yoghurt", "laban"],
  ["coriander", "cilantro", "dhania"],
  ["cumin", "jeera"],
  ["turmeric", "haldi"],
  ["fenugreek", "methi"],
  ["eggplant", "aubergine", "brinjal"],
  ["chilli", "chili", "chilly"],
  ["prawn", "shrimp"],
  ["napkin", "tissue", "serviette"],
];

const SYNONYMS: ReadonlyMap<string, readonly string[]> = new Map(
  SYNONYM_GROUPS.flatMap((group) => group.map((word) => [word, group] as const)),
);

/**
 * Every form of a word that counts as a match for it: the word itself, its
 * singular, and its synonyms. Lower case.
 *
 * A search matches inside words, so "rice" already finds "RICES". The
 * singular is what lets "tortillas" find "TORTILLA" and "tomatoes" find
 * "TOMATO".
 */
export function wordVariants(word: string): string[] {
  const lower = word.toLowerCase();
  const own = [lower, singular(lower)].filter((form): form is string => Boolean(form));

  return [...new Set(own.flatMap((form) => [form, ...(SYNONYMS.get(form) ?? [])]))];
}

/** The singular of an English plural, or nothing when the word is not one. */
function singular(lower: string): string | undefined {
  if (lower.length > 4 && lower.endsWith("ies")) return `${lower.slice(0, -3)}y`;
  if (lower.length > 4 && /(ches|shes|xes|sses|oes)$/.test(lower)) return lower.slice(0, -2);
  if (lower.length > 3 && lower.endsWith("s") && !lower.endsWith("ss")) return lower.slice(0, -1);
  return undefined;
}

const SEARCHED_FIELDS = ["name", "code", "brand", "category", "division"] as const;

/** A product matches a word when any searched field contains any of its forms. */
function matchesWord(word: string) {
  return {
    OR: wordVariants(word).flatMap((form) =>
      SEARCHED_FIELDS.map((field) => ({ [field]: contains(form) })),
    ),
  };
}

/**
 * How many words of a query a product matches, the same way matchesWord does.
 *
 * Zero unless at least one of the matched words is made of letters. "1kg"
 * alone matches half a catalogue and says nothing about what was wanted.
 */
function closenessScore(
  product: Record<(typeof SEARCHED_FIELDS)[number], string | null>,
  words: readonly string[],
): number {
  const text = SEARCHED_FIELDS.map((field) => product[field] ?? "")
    .join(" ")
    .toLowerCase();
  const matched = words.filter((word) =>
    wordVariants(word).some((form) => text.includes(form)),
  );

  return matched.some((word) => /^\p{L}{3,}$/u.test(word)) ? matched.length : 0;
}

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
   * match something: the name, code, brand, category or division. A word
   * matches in any of its forms (see wordVariants), so "flours" finds "ATTA".
   * Requiring every word is what lets "anything canned?" find a category
   * whose word is in no product name, and "stock powder knorr" find a name
   * written the other way round.
   *
   * When nothing matches every word, the closest products are returned
   * instead, marked `exact: false`: those matching the most words, so
   * "basmati rice 5kg" still finds the basmati rice when no name says 5KG.
   * Still only this client's range, and the item asked for is still not on
   * it, which the model is told to say.
   */
  async searchProducts(queries: readonly string[]): Promise<ProductSearchGroup[]> {
    return Promise.all(
      queries.slice(0, MAX_SEARCH_QUERIES).map(async (query) => {
        const words = searchWords(query);

        if (words.length === 0) return { query, products: [], more: false, exact: false };

        const rows = await this.prisma.approvedProduct.findMany({
          where: { product: { ...ORDERABLE, AND: words.map(matchesWord) } },
          orderBy: { product: { name: "asc" } },
          include: { product: true },
          take: MAX_PRODUCTS_PER_QUERY + 1,
        });

        if (rows.length > 0 || words.length === 1) {
          return {
            query,
            products: rows.slice(0, MAX_PRODUCTS_PER_QUERY).map(toClientProductRow),
            more: rows.length > MAX_PRODUCTS_PER_QUERY,
            exact: rows.length > 0,
          };
        }

        return { query, ...(await this.closest(words)), exact: false };
      }),
    );
  }

  /** The products matching the most of these words, best first. */
  private async closest(words: readonly string[]): Promise<CategoryProducts> {
    const rows = await this.prisma.approvedProduct.findMany({
      where: { product: { ...ORDERABLE, OR: words.map(matchesWord) } },
      orderBy: { product: { name: "asc" } },
      include: { product: true },
      take: CLOSEST_CANDIDATES,
    });

    // Sorting is stable, so products that match as many words stay in name order.
    const ranked = rows
      .map((row) => ({ row, score: closenessScore(row.product, words) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score);

    return {
      products: ranked.slice(0, MAX_PRODUCTS_PER_QUERY).map((entry) => toClientProductRow(entry.row)),
      more: ranked.length > MAX_PRODUCTS_PER_QUERY,
    };
  }

  /** The categories of the client's range, in alphabetical order. */
  async categories(): Promise<string[]> {
    const rows = await this.prisma.approvedProduct.findMany({
      where: { product: ORDERABLE },
      select: { product: { select: { category: true } } },
    });

    return [...new Set(rows.map((row) => row.product.category.trim()).filter(Boolean))].sort(
      (a, b) => a.localeCompare(b),
    );
  }

  /**
   * The client's products in a category, by name.
   *
   * Matched inside the category's name and in any case, so "canned" finds
   * "Canned" and "Canned Fruit" and "spices" finds "Spices & Nuts". A model
   * passes the word the client used, not the stored name.
   */
  async productsInCategory(category: string): Promise<CategoryProducts> {
    const rows = await this.prisma.approvedProduct.findMany({
      where: { product: { ...ORDERABLE, category: contains(category) ?? "" } },
      orderBy: { product: { name: "asc" } },
      include: { product: true },
      take: MAX_PRODUCTS_PER_CATEGORY + 1,
    });

    return {
      products: rows.slice(0, MAX_PRODUCTS_PER_CATEGORY).map(toClientProductRow),
      more: rows.length > MAX_PRODUCTS_PER_CATEGORY,
    };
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
   * Acme's contact details, as an Administrator set them (decision log,
   * 11 Dec 2026). The same for every client, and without who saved them.
   */
  async contact(): Promise<AcmeContact> {
    return readAcmeContact(this.prisma, { forStaff: false });
  }

  /**
   * What the client record holds about the account, and no more.
   *
   * Delivery cut-off times are not stored anywhere in the API, so they are
   * not here: the assistant points to the Contact screen for those and does
   * not answer from memory.
   */
  async account(): Promise<AccountBasics> {
    const client = await this.prisma.client.findFirst({
      select: {
        paymentTerms: true,
        creditLimitFils: true,
        accountManager: { select: { name: true } },
      },
    });

    return {
      ...(client?.paymentTerms ? { paymentTerms: client.paymentTerms } : {}),
      ...(client?.accountManager
        ? { accountManagerName: client.accountManager.name }
        : {}),
      ...(client?.creditLimitFils !== null && client?.creditLimitFils !== undefined
        ? { creditLimitFils: client.creditLimitFils }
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

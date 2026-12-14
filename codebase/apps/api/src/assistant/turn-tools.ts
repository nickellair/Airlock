import { z } from "zod";
import {
  ASSISTANT_LIMITS,
  type AssistantBlock,
  type AssistantCartProposal,
  type AssistantNoticeCode,
  type ClientProductRow,
} from "@app/contracts";
import type { AssistantLookups } from "./lookups/assistant-lookups.js";
import { MAX_SEARCH_QUERIES } from "./lookups/assistant-lookups.js";
import {
  proposeCart,
  reorderRequests,
  usualRequests,
  type CartRequest,
  type DeviceCartLine,
  type UnavailableItem,
} from "./lookups/propose-cart.js";
import type { ModelToolCall, ModelToolDefinition } from "./model/assistant-model.js";
import { productRef } from "./product-ref.js";

/** The lookups a turn needs, so a test can stand in for the database. */
export type TurnLookups = Pick<
  AssistantLookups,
  | "searchProducts"
  | "categories"
  | "productsInCategory"
  | "productsById"
  | "addresses"
  | "orders"
  | "order"
  | "recentOrderLines"
  | "orderLines"
  | "account"
  | "contact"
  | "client"
>;

/** A lookup the model made, with what it was told, kept for review. */
export interface ToolCallRecord {
  name: string;
  arguments: unknown;
  output: unknown;
}

const USUAL_WINDOW = 5;

/**
 * Strict function schemas: every property required, nothing extra, which is
 * what lets a provider guarantee the arguments parse. A strict schema cannot
 * express a range, so each call is checked again with Zod before it runs.
 */
export const TOOL_DEFINITIONS: ModelToolDefinition[] = [
  {
    name: "search_products",
    description:
      "Search the client's own approved product list. Pass one query per product or category asked about, using product words only (for example \"chicken breast\", \"canned\", \"basmati rice\"). Correct an obvious misspelling before searching. Several queries are answered in one call. A group with \"exact\": true holds products matching every word. A group with \"exact\": false means the item is not on this client's list, and its products, if any, are the closest ones that are. When a group is empty the result also lists the client's categories.",
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["queries"],
      properties: {
        queries: { type: "array", items: { type: "string" } },
      },
    },
  },
  {
    name: "browse_products",
    description:
      "Browse the client's approved list. With a null category it returns the names of the client's categories, for when they ask what they can order or what is on their list. With a category, from that list or in the client's words, it returns the products in it.",
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["category"],
      properties: {
        category: { anyOf: [{ type: "string" }, { type: "null" }] },
      },
    },
  },
  {
    name: "list_addresses",
    description: "The client's delivery addresses.",
    parameters: { type: "object", additionalProperties: false, required: [], properties: {} },
  },
  {
    name: "list_orders",
    description: "The client's recent orders, newest first, each with its status.",
    parameters: { type: "object", additionalProperties: false, required: [], properties: {} },
  },
  {
    name: "get_order",
    description:
      "One of the client's orders by its reference, with its status, its sales order number when Acme has entered one, and anything Acme changed when acknowledging it.",
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["reference"],
      properties: { reference: { type: "string" } },
    },
  },
  {
    name: "get_account",
    description:
      "The client's payment terms, account manager and credit limit. Acme's phone numbers, WhatsApp and email come from get_contact. Delivery cut-off times are not available anywhere: show notice:see_contact for those.",
    parameters: { type: "object", additionalProperties: false, required: [], properties: {} },
  },
  {
    name: "get_contact",
    description:
      "How to reach Acme: its phone numbers, WhatsApp numbers and email addresses, and its working hours, as Acme set them. The details are on the card; never repeat a number or address in your sentence.",
    parameters: { type: "object", additionalProperties: false, required: [], properties: {} },
  },
  {
    name: "propose_cart",
    description:
      "Prepare items for the client's cart. `items` adds quantities of products by the productId a search returned, or that the context lists. Each quantity is added on top of what the cart already holds, so to reach a total, pass the difference. `reorder` repeats a past order: from \"last_order\", from \"named_order\" with its reference, or \"usual\" for what the client orders regularly. Pass an empty items array and a null reorder to check the cart as it stands. The client reviews the cart and places the order themselves; this never places one.",
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["items", "reorder"],
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["productId", "quantity"],
            properties: {
              productId: { type: "string" },
              quantity: { type: "integer" },
            },
          },
        },
        reorder: {
          anyOf: [
            { type: "null" },
            {
              type: "object",
              additionalProperties: false,
              required: ["from", "reference"],
              properties: {
                from: { type: "string", enum: ["last_order", "named_order", "usual"] },
                reference: { anyOf: [{ type: "string" }, { type: "null" }] },
              },
            },
          ],
        },
      },
    },
  },
];

const searchArguments = z.object({
  queries: z.array(z.string().max(200)).min(1).max(MAX_SEARCH_QUERIES),
});

const browseArguments = z.object({ category: z.string().trim().min(1).max(100).nullable() });

const orderArguments = z.object({ reference: z.string().min(1).max(100) });

const proposeArguments = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        // Checked here so the model is told a quantity was unusable. Left to
        // the proposal, a bad one would be dropped without a word.
        quantity: z.number().int().min(1).max(ASSISTANT_LIMITS.lineQuantity),
      }),
    )
    .max(50),
  reorder: z
    .object({
      from: z.enum(["last_order", "named_order", "usual"]),
      reference: z.string().max(100).nullable(),
    })
    .refine(
      (reorder) => reorder.from !== "named_order" || Boolean(reorder.reference?.trim()),
      { message: "needs the order's reference when from is named_order", path: ["reference"] },
    )
    .nullable(),
});

/**
 * Runs the lookups the model asks for during one turn, and remembers what
 * they returned.
 *
 * What it remembers is the whole basis for the reply. Every card the turn
 * can show is a block registered here under a reference, built from database
 * rows. The model is handed the references and chooses among them; it is
 * never handed a way to describe a product, a price or an order itself.
 *
 * `known` is every product resolved for this client during the turn. It is
 * the only list a cart may be proposed from, so a product id the model made
 * up, or lifted from somewhere else, cannot reach a proposal.
 */
export class TurnTools {
  readonly blocks = new Map<string, AssistantBlock>();
  readonly notices = new Set<AssistantNoticeCode>();
  readonly calls: ToolCallRecord[] = [];
  proposal: AssistantCartProposal | undefined;

  private readonly known = new Map<string, ClientProductRow>();

  /**
   * Everything asked of the cart so far this turn.
   *
   * A proposal is always worked out from all of it, because the model may
   * call propose_cart more than once: to add some items and then repeat an
   * order, or to add and then check the result. Each call builds on the
   * last. Starting again from the cart on the phone would quietly throw
   * away what an earlier call put in.
   */
  private readonly requests: CartRequest[] = [];
  private readonly dropped: UnavailableItem[] = [];

  constructor(
    private readonly lookups: TurnLookups,
    private readonly deviceCart: readonly DeviceCartLine[],
  ) {}

  /** Makes products available to this turn, each with its card. */
  remember(products: readonly ClientProductRow[]): void {
    for (const product of products) {
      this.known.set(product.productId, product);
      this.blocks.set(productRef(product.productId), { kind: "product", product });
    }
  }

  nameOf(productId: string): string | undefined {
    return this.known.get(productId)?.name;
  }

  /**
   * Runs one call and returns what the model is told, as JSON.
   *
   * A lookup that fails to parse its arguments, or that the model invented,
   * is answered with an error the model can read. It is not an exception: a
   * model writing a bad call is an ordinary event, not a broken turn.
   */
  async execute(call: ModelToolCall): Promise<string> {
    const output = await this.run(call);
    this.calls.push({ name: call.name, arguments: call.arguments, output });
    return JSON.stringify(output);
  }

  private async run(call: ModelToolCall): Promise<unknown> {
    switch (call.name) {
      case "search_products": {
        const parsed = searchArguments.safeParse(call.arguments);
        if (!parsed.success) return invalid(parsed.error);
        return this.searchProducts(parsed.data.queries);
      }
      case "browse_products": {
        const parsed = browseArguments.safeParse(call.arguments);
        if (!parsed.success) return invalid(parsed.error);
        return this.browseProducts(parsed.data.category);
      }
      case "list_addresses":
        return this.listAddresses();
      case "list_orders":
        return this.listOrders();
      case "get_order": {
        const parsed = orderArguments.safeParse(call.arguments);
        if (!parsed.success) return invalid(parsed.error);
        return this.getOrder(parsed.data.reference);
      }
      case "get_account":
        return this.getAccount();
      case "get_contact":
        return this.getContact();
      case "propose_cart": {
        const parsed = proposeArguments.safeParse(call.arguments);
        if (!parsed.success) return invalid(parsed.error);
        return this.proposeCart(parsed.data);
      }
      default:
        return { error: `There is no lookup called ${call.name}.` };
    }
  }

  private async searchProducts(queries: string[]) {
    const groups = await this.lookups.searchProducts(queries);
    const anyEmpty = groups.some((group) => group.products.length === 0);

    return {
      groups: groups.map((group) => ({
        query: group.query,
        exact: group.exact,
        products: this.describe(group.products),
        more: group.more,
      })),
      // Somewhere to point when nothing came back, so the reply can offer a
      // way on instead of ending at "not on your list".
      ...(anyEmpty ? { yourCategories: await this.lookups.categories() } : {}),
    };
  }

  private async browseProducts(category: string | null) {
    const categories = await this.lookups.categories();
    if (category === null) return { categories, fullList: "The Shop screen lists every product." };

    const found = await this.lookups.productsInCategory(category);
    return {
      category,
      products: this.describe(found.products),
      more: found.more,
      ...(found.products.length === 0 ? { yourCategories: categories } : {}),
    };
  }

  /**
   * Makes products available to the turn and says what the model may know of
   * them. Names and codes are enough to tell products apart. Prices and
   * minimums are left out: the card carries them, and a model that was never
   * shown a price has none to repeat.
   */
  private describe(products: readonly ClientProductRow[]) {
    this.remember(products);

    return products.map((product) => ({
      ref: productRef(product.productId),
      productId: product.productId,
      name: product.name,
      code: product.code,
      brand: product.brand,
      category: product.category,
      packing: product.packing,
      unit: product.unit,
    }));
  }

  private async listAddresses() {
    const addresses = await this.lookups.addresses();
    if (addresses.length === 0) return { addresses: [] };

    this.blocks.set("addresses", { kind: "addresses", addresses });
    return { ref: "addresses", addresses: addresses.map((address) => address.label) };
  }

  private async listOrders() {
    const orders = await this.lookups.orders();
    return { orders: orders.map((view) => this.registerOrder(view)) };
  }

  private async getOrder(reference: string) {
    const view = await this.lookups.order(reference);
    return view ? { found: true, order: this.registerOrder(view) } : { found: false };
  }

  private registerOrder(view: Awaited<ReturnType<TurnLookups["orders"]>>[number]) {
    const { order, revision } = view;
    const ref = `order:${order.reference}`;
    this.blocks.set(ref, { kind: "order", order });

    const revisionRef = `revision:${order.reference}`;
    if (revision) {
      this.blocks.set(revisionRef, {
        kind: "revision",
        reference: order.reference,
        revision,
      });
    }

    return {
      ref,
      reference: order.reference,
      status: order.status,
      placedAt: order.placedAt,
      address: order.addressLabel,
      items: order.lines.map((line) => line.name),
      ...(revision ? { changedByAcme: true, revisionRef } : { changedByAcme: false }),
    };
  }

  private async getAccount() {
    const account = await this.lookups.account();
    const known = [
      ...(account.paymentTerms ? ["payment terms"] : []),
      ...(account.accountManagerName ? ["account manager"] : []),
      ...(account.creditLimitFils !== undefined ? ["credit limit"] : []),
    ];
    if (known.length === 0) return { known };

    this.blocks.set("account", { kind: "account", ...account });
    return { ref: "account", known };
  }

  /**
   * Acme's contact details, on a card (decision log, 11 Dec 2026 D3). With no
   * way to reach Acme set, the model is told nothing is known and shows the
   * see_contact notice instead, as it does for get_account.
   */
  private async getContact() {
    const contact = await this.lookups.contact();
    if (contact.points.length === 0) return { known: [] };

    this.blocks.set("contact", {
      kind: "contact",
      points: contact.points,
      ...(contact.hours ? { hours: contact.hours } : {}),
    });
    return {
      ref: "contact",
      known: [...new Set(contact.points.map((point) => point.kind))],
    };
  }

  private async proposeCart(input: z.infer<typeof proposeArguments>) {
    this.requests.push(
      ...input.items.map(
        (item): CartRequest => ({
          productId: item.productId,
          quantity: item.quantity,
          mode: "add",
        }),
      ),
    );

    const repeated = input.reorder ? await this.reorder(input.reorder) : null;

    // Told to the model the way get_order tells it, and nothing is said to
    // the client about their history: they have one, just not this order.
    // With nothing else asked of the cart there is no proposal to make.
    const orderNotFound = repeated?.outcome === "order_not_found";
    if (orderNotFound && this.requests.length === 0) return { orderFound: false };

    if (repeated?.outcome === "no_history") this.notices.add("no_order_history");

    if (repeated?.outcome === "found") {
      this.requests.push(...repeated.requests);

      for (const item of repeated.unavailable) {
        const seen = this.dropped.some(
          (other) => other.productId === item.productId && other.name === item.name,
        );
        if (!seen) this.dropped.push(item);
      }
    }

    const proposal = proposeCart({
      deviceCart: this.deviceCart,
      known: [...this.known.values()],
      requests: this.requests,
    });

    proposal.unavailable.push(...this.dropped);
    this.proposal = proposal;

    return {
      attached: "The cart card is shown to the client automatically.",
      linesSet: proposal.lines.map((line) => line.product.name),
      raisedToMinimum: proposal.lines
        .filter((line) => line.raisedFrom !== undefined)
        .map((line) => line.product.name),
      cannotBeOrdered: proposal.unavailable.map(
        (item) => item.name ?? item.productId ?? "an item",
      ),
      reachesMinimumOrderValue: proposal.meetsMinimum,
      ...(repeated?.outcome === "no_history" ? { noOrderHistory: true } : {}),
      ...(orderNotFound ? { orderFound: false } : {}),
    };
  }

  /**
   * What to ask of the cart to repeat a past order.
   *
   * Two ways of having nothing to repeat, kept apart because they are told
   * to the client differently: a client with too few orders has no history
   * to speak of, and a client who named an order that is not theirs simply
   * has no such order.
   */
  private async reorder(reorder: {
    from: "last_order" | "named_order" | "usual";
    reference: string | null;
  }): Promise<
    | { outcome: "found"; requests: CartRequest[]; unavailable: UnavailableItem[] }
    | { outcome: "no_history" }
    | { outcome: "order_not_found" }
  > {
    if (reorder.from === "usual") {
      const recent = await this.lookups.recentOrderLines(USUAL_WINDOW);
      const ids = recent.flat().map((line) => line.productId);
      const usual = usualRequests(recent, await this.resolve(ids));

      return usual ? { outcome: "found", ...usual } : { outcome: "no_history" };
    }

    const lines =
      reorder.from === "named_order"
        ? await this.lookups.orderLines(reorder.reference ?? "")
        : ((await this.lookups.recentOrderLines(1))[0] ?? null);

    if (!lines) {
      return {
        outcome: reorder.from === "named_order" ? "order_not_found" : "no_history",
      };
    }

    return {
      outcome: "found",
      ...reorderRequests(lines, await this.resolve(lines.map((line) => line.productId))),
    };
  }

  /** Today's rows for these ids, for the ones this client can still order. */
  private async resolve(productIds: readonly string[]): Promise<ClientProductRow[]> {
    const rows = await this.lookups.productsById(
      [...new Set(productIds)].filter(Boolean),
    );
    this.remember(rows);
    return rows;
  }
}

function invalid(error: z.ZodError): { error: string } {
  return {
    error: `Those arguments were not valid: ${error.issues
      .map((issue) => `${issue.path.join(".") || "arguments"} ${issue.message}`)
      .join("; ")}`,
  };
}

import { z } from "zod";
import type {
  AssistantBlock,
  AssistantCartProposal,
  AssistantNoticeCode,
  ClientProductRow,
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

/** The lookups a turn needs, so a test can stand in for the database. */
export type TurnLookups = Pick<
  AssistantLookups,
  | "searchProducts"
  | "productsById"
  | "addresses"
  | "orders"
  | "order"
  | "recentOrderLines"
  | "orderLines"
  | "account"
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
      "Search the client's own approved product list. Pass one query per product or category asked about, using product words only (for example \"chicken breast\", \"canned\", \"basmati rice\"). Several queries are answered in one call. A query with no products means the item is not on this client's list.",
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
      "The client's payment terms and account manager. Delivery cut-off times and Acme's contact details are not available here: show notice:see_contact for those.",
    parameters: { type: "object", additionalProperties: false, required: [], properties: {} },
  },
  {
    name: "propose_cart",
    description:
      "Prepare items for the client's cart. `items` adds quantities of products by the productId a search returned or that is already in the cart. `reorder` repeats a past order: from \"last_order\", from \"named_order\" with its reference, or \"usual\" for what the client orders regularly. Pass an empty items array and a null reorder to check the cart as it stands. The client reviews the cart and places the order themselves; this never places one.",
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

const orderArguments = z.object({ reference: z.string().min(1).max(100) });

const proposeArguments = z.object({
  items: z
    .array(z.object({ productId: z.string().min(1), quantity: z.number() }))
    .max(50),
  reorder: z
    .object({
      from: z.enum(["last_order", "named_order", "usual"]),
      reference: z.string().max(100).nullable(),
    })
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

    return {
      groups: groups.map((group) => {
        this.remember(group.products);

        return {
          query: group.query,
          // Names and codes are enough to tell products apart. Prices and
          // minimums are left out: the card carries them, and a model that
          // was never shown a price has none to repeat.
          products: group.products.map((product) => ({
            ref: productRef(product.productId),
            productId: product.productId,
            name: product.name,
            code: product.code,
            brand: product.brand,
            category: product.category,
            packing: product.packing,
            unit: product.unit,
          })),
          more: group.more,
        };
      }),
    };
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
    if (!account.paymentTerms && !account.accountManagerName) return { known: [] };

    this.blocks.set("account", { kind: "account", ...account });
    return {
      ref: "account",
      known: [
        ...(account.paymentTerms ? ["payment terms"] : []),
        ...(account.accountManagerName ? ["account manager"] : []),
      ],
    };
  }

  private async proposeCart(input: z.infer<typeof proposeArguments>) {
    const requests: CartRequest[] = input.items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      mode: "add",
    }));
    const dropped: UnavailableItem[] = [];
    let noHistory = false;

    if (input.reorder) {
      const repeated = await this.reorder(input.reorder);

      if (repeated) {
        requests.push(...repeated.requests);
        dropped.push(...repeated.unavailable);
      } else {
        noHistory = true;
        this.notices.add("no_order_history");
      }
    }

    const proposal = proposeCart({
      deviceCart: this.deviceCart,
      known: [...this.known.values()],
      requests,
    });

    proposal.unavailable.push(...dropped);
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
      ...(noHistory ? { noOrderHistory: true } : {}),
    };
  }

  /** Null when there is no order, or too little history, to repeat. */
  private async reorder(reorder: { from: string; reference: string | null }) {
    if (reorder.from === "usual") {
      const recent = await this.lookups.recentOrderLines(USUAL_WINDOW);
      const ids = recent.flat().map((line) => line.productId);
      return usualRequests(recent, await this.resolve(ids));
    }

    const lines =
      reorder.from === "named_order" && reorder.reference
        ? await this.lookups.orderLines(reorder.reference)
        : ((await this.lookups.recentOrderLines(1))[0] ?? null);

    if (!lines) return null;

    return reorderRequests(
      lines,
      await this.resolve(lines.map((line) => line.productId)),
    );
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

export function productRef(productId: string): string {
  return `product:${productId}`;
}

function invalid(error: z.ZodError): { error: string } {
  return {
    error: `Those arguments were not valid: ${error.issues
      .map((issue) => `${issue.path.join(".") || "arguments"} ${issue.message}`)
      .join("; ")}`,
  };
}

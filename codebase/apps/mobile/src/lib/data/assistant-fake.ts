import {
  assistantTurnSchema,
  meetsMinimumOrderValue,
  minimumQuantity,
  orderTotals,
  shortfallToMinimumFils,
  type AssistantBlock,
  type AssistantCartProposal,
  type AssistantChip,
  type AssistantNoticeCode,
  type AssistantOrder,
  type AssistantTurn,
  type AssistantTurnRequest,
  type Order,
} from "@app/contracts";
import { ACCOUNT_MANAGER, ADDRESSES, CLIENT, ACME_CONTACT } from "./fixtures/client";
import { APPROVED_PRODUCTS } from "./fixtures/products.generated";
import { ORDERS } from "./fixtures/orders";
import { latestRevision } from "./index";
import type { ShopProduct } from "./view-models";

/**
 * A stand-in for the Acme Assistant, for the demo.
 *
 * The demo has no server, and its product ids are product codes the server
 * never issued, so the real endpoint cannot answer it. This answers from the
 * fixtures instead, by matching a few words, so the chat screen can be used
 * and reviewed in Expo Go with nothing running.
 *
 * It is not a model and does not pretend to be one. What it does keep is the
 * server's rules, because those are what the screen has to render correctly:
 * a sentence never states a figure, a cart line is only ever raised, a
 * quantity below the minimum is raised to it, the notices come in the order
 * the server adds them, and the first reply says the conversation is saved.
 * Every reply is parsed with the contract's own schema before it is returned,
 * so the stand-in cannot drift from what the real one sends.
 */

const STOP_WORDS = new Set([
  "add", "and", "the", "for", "some", "please", "can", "you", "what", "whats",
  "price", "much", "how", "have", "any", "your", "with", "cartons", "carton",
  "units", "unit", "pcs", "pieces", "packs", "pack", "kgs", "kilos", "kilo",
  "give", "want", "need", "order", "cart", "more", "also", "anything",
]);

const words = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 3 && !STOP_WORDS.has(word));

/** The products whose names share the most words with the text, best first. */
function findProducts(text: string, limit: number): ShopProduct[] {
  const wanted = words(text);
  if (wanted.length === 0) return [];

  return APPROVED_PRODUCTS.map((product) => {
    const name = product.name.toLowerCase();
    return { product, score: wanted.filter((word) => name.includes(word)).length };
  })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name))
    .slice(0, limit)
    .map((hit) => hit.product);
}

const byId = (productId: string) =>
  APPROVED_PRODUCTS.find((product) => product.productId === productId);

const minimumOf = (product: ShopProduct) => minimumQuantity(product.moq, undefined);

/** Newest first, the way the Orders screen lists them. */
const ordersNewestFirst = (): Order[] =>
  [...ORDERS].sort((a, b) => b.placedAt.localeCompare(a.placedAt));

function toAssistantOrder(order: Order): AssistantOrder {
  return {
    reference: order.reference,
    status: order.status,
    placedAt: order.placedAt,
    addressLabel: order.address.label,
    ...(order.soNumber ? { soNumber: order.soNumber } : {}),
    lines: order.lines.map((line) => ({
      name: line.name,
      ...(line.code ? { code: line.code } : {}),
      unit: line.unit,
      quantity: line.quantity,
      unitPriceFils: line.unitPriceFils,
    })),
    totals: orderTotals(order.lines),
  };
}

interface Proposed {
  product: ShopProduct;
  /** How many the client asked for, before the minimum and the cart. */
  requested: number;
}

/**
 * A cart proposal, as the server builds one.
 *
 * Each request adds to what the phone already holds, and the line is raised
 * to its minimum when that is still short of it. The totals are for the
 * whole cart afterwards, which is what the minimum order value is measured on.
 */
function propose(
  request: AssistantTurnRequest,
  wanted: Proposed[],
  unavailableNames: string[],
): AssistantCartProposal {
  const held = new Map(request.cart.map((line) => [line.productId, line.quantity]));
  const lines: AssistantCartProposal["lines"] = [];

  for (const { product, requested } of wanted) {
    const before = held.get(product.productId) ?? 0;
    const asked = before + requested;
    const quantity = Math.max(asked, minimumOf(product));

    held.set(product.productId, quantity);
    // What the line was asked to hold, cart included, as the server records it.
    lines.push({
      product,
      quantity,
      ...(asked < quantity ? { raisedFrom: asked } : {}),
    });
  }

  const unavailable = [
    ...unavailableNames.map((name) => ({ name })),
    ...request.cart
      .filter((line) => !byId(line.productId))
      .map((line) => ({ productId: line.productId })),
  ];

  const totals = orderTotals(
    [...held].flatMap(([productId, quantity]) => {
      const product = byId(productId);
      return product ? [{ quantity, unitPriceFils: product.clientPriceFils }] : [];
    }),
  );

  return {
    lines,
    unavailable,
    totals,
    meetsMinimum: meetsMinimumOrderValue(totals),
    shortfallFils: shortfallToMinimumFils(totals),
  };
}

/** "add 2 almond powder, 1 capers and 3 basmati rice", read item by item. */
function itemsAsked(message: string): { text: string; quantity: number }[] {
  return message
    .replace(/^\s*(please\s+)?(add|order|get me|i need|i want)\b/i, "")
    .split(/,|\band\b/i)
    .map((part) => {
      const match = /(\d+)/.exec(part);
      return {
        text: part.replace(/\d+/g, " "),
        quantity: match ? Math.max(1, Number(match[1])) : 1,
      };
    })
    .filter((item) => words(item.text).length > 0);
}

interface Reply {
  status?: AssistantTurn["status"];
  text?: string;
  blocks?: AssistantBlock[];
  proposal?: AssistantCartProposal;
  notices?: AssistantNoticeCode[];
  chips?: AssistantChip[];
}

function reply(request: AssistantTurnRequest, answer: Reply): AssistantTurn {
  const proposal = answer.proposal;
  const blocks: AssistantBlock[] = [
    ...(answer.text ? [{ kind: "text" as const, text: answer.text }] : []),
    ...(answer.blocks ?? []),
  ];

  // In the order the server adds them: from the proposal, then the lookups,
  // then the line about the conversation being kept.
  if (proposal?.lines.some((line) => line.raisedFrom !== undefined)) {
    blocks.push({ kind: "notice", code: "moq_raised" });
  }
  if (proposal && proposal.unavailable.length > 0) {
    blocks.push({ kind: "notice", code: "no_longer_available" });
  }
  if (proposal && !proposal.meetsMinimum) {
    blocks.push({ kind: "notice", code: "mov_shortfall" });
  }
  for (const code of answer.notices ?? []) blocks.push({ kind: "notice", code });
  if (request.history.length === 0) blocks.push({ kind: "notice", code: "conversation_saved" });

  return assistantTurnSchema.parse({
    status: answer.status ?? "ok",
    blocks,
    ...(proposal ? { cartProposal: proposal } : {}),
    chips: answer.chips ?? [],
  });
}

const accountBlock = (): AssistantBlock => ({
  kind: "account",
  ...(CLIENT.paymentTerms ? { paymentTerms: CLIENT.paymentTerms } : {}),
  accountManagerName: ACCOUNT_MANAGER.split(" · ")[0] ?? ACCOUNT_MANAGER,
});

/** One reply to one message. Synchronous and pure, for the tests. */
export function scriptedTurn(request: AssistantTurnRequest): AssistantTurn {
  const message = request.message.toLowerCase();

  // Before the lookups: "cut-off for delivery" would otherwise be read as a
  // question about addresses.
  if (/cut.?off/.test(message)) {
    return reply(request, { notices: ["see_contact"], chips: ["contact_acme"] });
  }

  // Acme's contact details, on a card (decision log, 11 Dec 2026 D3).
  if (/contact|call|phone|reach|whats.?app|email|e-mail/.test(message)) {
    return reply(request, {
      text: "Here is how to reach Acme.",
      blocks: [
        {
          kind: "contact",
          points: ACME_CONTACT.points,
          ...(ACME_CONTACT.hours ? { hours: ACME_CONTACT.hours } : {}),
        },
      ],
      chips: ["contact_acme"],
    });
  }

  // Not a bare "off": the hyphen in "cut-off" is a word boundary.
  if (/discount|% off|cheaper|deal/.test(message)) {
    return reply(request, {
      text: "Prices are set by Acme for your account. Your account manager can help with pricing.",
      blocks: [accountBlock()],
      chips: ["contact_acme", "browse_products"],
    });
  }

  if (/reorder|again|usual|same as last/.test(message)) {
    const last = ordersNewestFirst()[0];
    if (!last) {
      return reply(request, { notices: ["no_order_history"], chips: ["browse_products"] });
    }

    const wanted: Proposed[] = [];
    const gone: string[] = [];
    for (const line of last.lines) {
      const product = byId(line.productId);
      if (product) wanted.push({ product, requested: line.quantity });
      else gone.push(line.name);
    }

    return reply(request, {
      text: "Your last order is in your cart, at today's prices.",
      proposal: propose(request, wanted, gone),
      chips: ["review_cart", "browse_products"],
    });
  }

  if (/^\s*(please\s+)?(add|order|get me|i need|i want)\b/.test(message)) {
    const wanted: Proposed[] = [];
    let missing = false;

    for (const item of itemsAsked(request.message)) {
      const [product] = findProducts(item.text, 1);
      if (product) wanted.push({ product, requested: item.quantity });
      else missing = true;
    }

    if (wanted.length === 0) {
      return reply(request, { notices: ["not_on_list"], chips: ["browse_products"] });
    }

    return reply(request, {
      text: "Those are in your cart to review.",
      proposal: propose(request, wanted, []),
      notices: missing ? ["not_on_list"] : [],
      chips: ["review_cart", "browse_products"],
    });
  }

  if (/where|status|so number|last order|acme-?\d/.test(message)) {
    const named = /acme-?(\d{6})/.exec(message);
    const order = named
      ? ORDERS.find((candidate) => candidate.reference === `AC-${named[1]}`)
      : ordersNewestFirst()[0];

    if (!order) {
      return reply(request, {
        text: "I couldn't find that order on your account.",
        chips: ["last_order_status"],
      });
    }

    const revision = latestRevision(order);

    return reply(request, {
      text: revision
        ? "Here is that order, and what Acme changed when acknowledging it."
        : "Here is that order.",
      blocks: [
        { kind: "order", order: toAssistantOrder(order) },
        ...(revision
          ? [{ kind: "revision" as const, reference: order.reference, revision }]
          : []),
      ],
      chips: ["reorder_last_order", "contact_acme"],
    });
  }

  if (/address|deliver/.test(message)) {
    return reply(request, {
      text: "Here are the addresses Acme delivers to for you.",
      blocks: [{ kind: "addresses", addresses: ADDRESSES }],
      chips: ["browse_products"],
    });
  }

  if (/account manager|manager|payment|terms/.test(message)) {
    return reply(request, {
      text: "Here are your account details.",
      blocks: [accountBlock()],
      chips: ["contact_acme"],
    });
  }

  const found = findProducts(request.message, 3);
  if (found.length > 0) {
    return reply(request, {
      text: "Here is what I found on your list.",
      blocks: found.map((product) => ({ kind: "product" as const, product })),
      chips: ["review_cart", "browse_products"],
    });
  }

  return reply(request, {
    status: "refused",
    notices: ["off_topic"],
  });
}

/** The stand-in, with the pause a real reply takes. */
export async function fakeAssistantTurn(request: AssistantTurnRequest): Promise<AssistantTurn> {
  await new Promise((resolve) => setTimeout(resolve, 1_200 + Math.random() * 800));
  return scriptedTurn(request);
}

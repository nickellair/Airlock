import type {
  AssistantCartProposal,
  AssistantChip,
  AssistantNoticeCode,
  AssistantTurn,
} from "@app/contracts";
import { minimumFor } from "@/lib/cart/cart-state";
import type { TurnFailure } from "./conversation";

/**
 * Every word of the Acme Assistant screen that the app writes.
 *
 * The assistant writes one short sentence per reply and nothing else: every
 * figure, name and status is on a card, and every fixed sentence is here.
 * The server names a notice by its code and the app words it, beside the data
 * it needs, so an amount is formatted by the code that formats every other
 * amount.
 *
 * Kept in one file for the same reason revision-copy.ts is: two places that
 * word the same thing drift apart. The records below are keyed by the
 * contract's own enums, so a notice or chip added to the contract fails to
 * compile here until it has words.
 *
 * Voice: plain, brief, sentence case. No apologies, no em dashes, and
 * "address", never "branch" (decision D3 of the assistant scope entry).
 */

export const HEADER = {
  eyebrow: "Acme Assistant",
  title: "Ordering concierge",
  close: "Close assistant",
  typing: "Acme Assistant is replying",
  slow: "Still working on it.",
} as const;

export const COMPOSER = {
  placeholder: "Ask about products or orders",
  send: "Send",
  /** From this many characters, the count of what is left is shown. */
  warnFrom: 900,
  left: (n: number) => (n === 1 ? "1 character left" : `${n} characters left`),
} as const;

/**
 * The opening line.
 *
 * The app's, not the assistant's: the assistant's sentences cannot name the
 * account, and this one should. Filled from the signed-in client.
 */
export function greeting(client?: { name: string; code: string } | null): string {
  const intro = client
    ? `Good to see you. I'm on your ${client.name} account (${client.code}).`
    : "Good to see you.";

  return `${intro} Ask about your products, prices or orders, or build an order here.`;
}

/** Where a chip goes, or what it says on the client's behalf. */
export type ChipAction = { send: string } | { go: "/cart" | "/shop" | "/account/contact" };

export const CHIPS: Record<AssistantChip, { label: string; action: ChipAction }> = {
  review_cart: { label: "Review cart", action: { go: "/cart" } },
  browse_products: { label: "Browse my products", action: { go: "/shop" } },
  reorder_last_order: {
    label: "Reorder my last order",
    action: { send: "Reorder my last order" },
  },
  last_order_status: {
    label: "Where is my last order?",
    action: { send: "Where is my last order?" },
  },
  delivery_addresses: {
    label: "My delivery addresses",
    action: { send: "What are my delivery addresses?" },
  },
  contact_acme: { label: "Contact Acme", action: { go: "/account/contact" } },
};

export const CONTACT_LINK = "Open Contact Acme";
/** Beside CONTACT_LINK when Acme has a WhatsApp number (11 Dec 2026 D3). */
export const WHATSAPP_LINK = "Chat on WhatsApp";

/** The contact card: Acme's details as an Administrator set them. */
export const CONTACT_CARD = {
  title: "Contact Acme",
  whatsapp: "Chat on WhatsApp",
  hours: "Working hours",
} as const;
export const TRY_AGAIN = "Try again";

/**
 * A notice, worded.
 *
 * `contact` asks for a link to the Contact Acme screen under the line. `quiet`
 * marks the one notice that is a statement about the conversation rather than
 * part of the answer, and is drawn as a system line.
 */
export interface NoticeText {
  text: string;
  contact?: boolean;
  retry?: boolean;
  quiet?: boolean;
}

const NOTICES: Record<AssistantNoticeCode, NoticeText | null> = {
  conversation_saved: {
    text: "This conversation is kept for 90 days so Acme can check the assistant's answers.",
    quiet: true,
  },
  // Worded per line, from the proposal. See moqLines.
  moq_raised: null,
  // Drawn with MovNotice, from the proposal's totals, as on the Cart screen.
  mov_shortfall: null,
  not_on_list: {
    text: "That's not on your approved list. Your account manager can help.",
  },
  no_longer_available: {
    text: "Some items from that order can no longer be ordered.",
  },
  no_order_history: {
    text: "There aren't enough past orders to go on yet. Browse your products to start one.",
  },
  see_contact: {
    text: "For delivery cut-off times and how to reach Acme, see Contact Acme.",
    contact: true,
  },
  off_topic: { text: "I can only help with your Acme orders and products." },
  // Depends on whether the reply has cards. See noticeText.
  fallback: null,
  limit_reached: {
    text: "Your account has used today's messages. The assistant is back tomorrow, and Acme can help in the meantime.",
    contact: true,
  },
  unavailable: {
    text: "The assistant can't answer right now. Your cart is unchanged. Try again in a few minutes, or contact Acme.",
    retry: true,
  },
};

const FALLBACK_WITH_CARDS = "Here is what I found.";
const FALLBACK_ALONE =
  "I couldn't answer that as asked. Try asking another way, or pick an option below.";

/** Whether a reply shows anything besides sentences and notices. */
function hasCards(turn: AssistantTurn): boolean {
  return (
    turn.cartProposal !== undefined ||
    turn.blocks.some((block) => block.kind !== "text" && block.kind !== "notice")
  );
}

/**
 * The words for a notice in this reply, or null when it is drawn some other
 * way: the shortfall by MovNotice and a raised minimum per line, both from
 * the cart proposal.
 */
export function noticeText(code: AssistantNoticeCode, turn: AssistantTurn): NoticeText | null {
  if (code === "fallback") {
    return { text: hasCards(turn) ? FALLBACK_WITH_CARDS : FALLBACK_ALONE };
  }

  return NOTICES[code];
}

/**
 * One sentence per line raised to its minimum.
 *
 * `quantity` is what the line holds afterwards, not an amount added, and
 * `raisedFrom` is what the client asked the line to hold, counting what the
 * cart already had. So the sentence names both ends of the raise.
 */
export function moqLines(proposal: AssistantCartProposal): string[] {
  return proposal.lines.flatMap((line) =>
    line.raisedFrom === undefined
      ? []
      : [
          `The minimum for ${line.product.name} is ${minimumFor(line.product)}, so I've raised it from ${line.raisedFrom} to ${line.quantity}.`,
        ],
  );
}

export const CART_CARD = {
  eyebrow: "In your cart",
  raised: (from: number) => `Raised from ${from} to the minimum`,
  unavailableHeading: "Can't be ordered",
  unnamed: "An item no longer in your range",
  subtotal: "Cart subtotal",
  beforeVat: "before VAT",
  review: "Review and place order",
  caption: "Choose the address and place the order on the Cart screen.",
} as const;

export const PRODUCT_CARD = {
  add: "Add",
  minimum: (n: number) => `Min ${n}`,
  inCart: (n: number) => `In cart · ${n}`,
} as const;

export const ACCOUNT_CARD = {
  title: "Your account",
  manager: "Account manager",
  terms: "Payment terms",
  credit: "Credit limit",
  empty: "These details aren't on your account yet. Contact Acme for help.",
} as const;

export const ADDRESSES_CARD = { title: "Your delivery addresses" } as const;

/** The line under a message that could not be sent, or got no answer. */
export function failureText(failure: TurnFailure): string {
  switch (failure.kind) {
    case "offline":
      return "Not sent. Check your connection and try again.";
    case "timeout":
      return "No answer came back. Try again.";
    case "malformed":
      return "That reply couldn't be shown. Try again.";
    case "server":
      return failure.message;
  }
}

/** Every fixed string above, for the test that checks the house style. */
export function allCopy(): string[] {
  const proposalExample: AssistantCartProposal = {
    lines: [],
    unavailable: [],
    totals: { subtotalFils: 0, vatFils: 0, totalFils: 0 },
    meetsMinimum: false,
    shortfallFils: 30_000,
  };
  const emptyTurn: AssistantTurn = { status: "ok", blocks: [], chips: [] };

  return [
    ...Object.values(HEADER),
    COMPOSER.placeholder,
    COMPOSER.send,
    COMPOSER.left(1),
    COMPOSER.left(50),
    greeting({ name: "Copper Pot Kitchen", code: "TST-B-0001" }),
    greeting(null),
    ...Object.values(CHIPS).flatMap((chip) => [
      chip.label,
      ..."send" in chip.action ? [chip.action.send] : [],
    ]),
    CONTACT_LINK,
    WHATSAPP_LINK,
    ...Object.values(CONTACT_CARD),
    TRY_AGAIN,
    ...Object.values(NOTICES).flatMap((notice) => (notice ? [notice.text] : [])),
    FALLBACK_WITH_CARDS,
    FALLBACK_ALONE,
    ...moqLines(proposalExample),
    ...Object.values(CART_CARD).map((value) =>
      typeof value === "function" ? value(2) : value,
    ),
    ...Object.values(PRODUCT_CARD).map((value) =>
      typeof value === "function" ? value(6) : value,
    ),
    ...Object.values(ACCOUNT_CARD),
    ...Object.values(ADDRESSES_CARD),
    failureText({ kind: "offline" }),
    failureText({ kind: "timeout" }),
    failureText({ kind: "malformed" }),
    noticeText("fallback", emptyTurn)?.text ?? "",
  ];
}

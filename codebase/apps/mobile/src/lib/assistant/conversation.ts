import {
  ASSISTANT_LIMITS,
  type AssistantChip,
  type AssistantHistoryMessage,
  type AssistantTurn,
  type AssistantTurnRequest,
} from "@app/contracts";
import { ApiError, FALLBACK_MESSAGE } from "@/lib/api/failure";

/**
 * A conversation with the Acme Assistant, as the phone holds it.
 *
 * Pure: no React and nothing native, so every rule about what goes back to
 * the server is unit tested. The server keeps no conversation. Each message
 * carries the recent history with it, built here, and the server treats every
 * word of it as something the client typed, never as an instruction.
 *
 * Three rules shape it:
 *
 * - The greeting is the app's, not the assistant's, and is never sent. The
 *   server adds its "conversation saved" notice only to a turn whose history
 *   is empty, so a greeting sent back as history would suppress it.
 * - Only exchanges the model actually took part in are history: a message
 *   that failed, or one answered with the daily limit or "unavailable", was
 *   never put to the model, and repeating it would put words in its mouth.
 * - What the assistant said is sent as its own sentences and the ids of the
 *   products it showed. Never the app's notice copy, which the model did not
 *   write, and never a price, which the server looks up again anyway.
 */

export type TurnFailure =
  | { kind: "offline" | "timeout" | "malformed" }
  | { kind: "server"; message: string };

export type Entry =
  | { id: string; kind: "greeting" }
  | {
      id: string;
      kind: "user";
      text: string;
      state: "sending" | "sent" | "failed";
      failure?: TurnFailure;
    }
  | { id: string; kind: "reply"; replyTo: string; turn: AssistantTurn };

export interface Conversation {
  entries: Entry[];
}

export type ConversationAction =
  | { type: "sent"; id: string; text: string }
  | { type: "answered"; userId: string; id: string; turn: AssistantTurn }
  | { type: "failed"; userId: string; failure: TurnFailure }
  | { type: "retried"; userId: string }
  | { type: "reset" };

export const GREETING_ID = "greeting";

export const INITIAL_CONVERSATION: Conversation = {
  entries: [{ id: GREETING_ID, kind: "greeting" }],
};

/** Replies that the model produced, and so belong in its history. */
const HEARD: ReadonlySet<AssistantTurn["status"]> = new Set(["ok", "refused"]);

function setUser(
  entries: Entry[],
  userId: string,
  change: (entry: Extract<Entry, { kind: "user" }>) => Entry,
): Entry[] {
  return entries.map((entry) =>
    entry.kind === "user" && entry.id === userId ? change(entry) : entry,
  );
}

export function conversationReducer(
  state: Conversation,
  action: ConversationAction,
): Conversation {
  switch (action.type) {
    case "sent":
      return {
        entries: [
          ...state.entries,
          { id: action.id, kind: "user", text: action.text, state: "sending" },
        ],
      };

    case "answered":
      return {
        entries: [
          ...setUser(state.entries, action.userId, (entry) => ({
            id: entry.id,
            kind: "user",
            text: entry.text,
            state: "sent",
          })),
          { id: action.id, kind: "reply", replyTo: action.userId, turn: action.turn },
        ],
      };

    case "failed":
      return {
        entries: setUser(state.entries, action.userId, (entry) => ({
          ...entry,
          state: "failed",
          failure: action.failure,
        })),
      };

    case "retried":
      return {
        entries: setUser(state.entries, action.userId, (entry) => ({
          id: entry.id,
          kind: "user",
          text: entry.text,
          state: "sending",
        })),
      };

    case "reset":
      return INITIAL_CONVERSATION;
  }
}

/** The message waiting for a reply, if one is. There is never more than one. */
export function pendingUserId(conversation: Conversation): string | undefined {
  return conversation.entries.find(
    (entry) => entry.kind === "user" && entry.state === "sending",
  )?.id;
}

/**
 * Whether a failed message may be sent again.
 *
 * Only the last thing in the conversation. Once the client has moved on and
 * typed something else, resending an older message would answer a question
 * out of order.
 */
export function canRetry(conversation: Conversation, userId: string): boolean {
  const last = conversation.entries.at(-1);
  return last?.kind === "user" && last.id === userId && last.state === "failed";
}

/** The ids of the products a reply showed, cards first, in order. */
function shownProductIds(turn: AssistantTurn): string[] {
  const ids = [
    ...turn.blocks.flatMap((block) =>
      block.kind === "product" ? [block.product.productId] : [],
    ),
    ...(turn.cartProposal?.lines.map((line) => line.product.productId) ?? []),
  ];

  return [...new Set(ids)].slice(0, ASSISTANT_LIMITS.shownProducts);
}

function assistantText(turn: AssistantTurn): string {
  return turn.blocks
    .flatMap((block) => (block.kind === "text" ? [block.text] : []))
    .join(" ")
    .slice(0, ASSISTANT_LIMITS.historyEntryChars);
}

/**
 * The history to send with the next message, oldest first.
 *
 * Built from whole exchanges, a message and the reply to it, so trimming to
 * the limit never leaves a reply without the question it answered.
 * `before`, when given, stops at that entry: a retried message is sent with
 * the history it had the first time.
 */
export function historyFor(
  conversation: Conversation,
  before?: string,
): AssistantHistoryMessage[] {
  const pairs: [AssistantHistoryMessage, AssistantHistoryMessage][] = [];
  const entries = conversation.entries;

  for (const [index, entry] of entries.entries()) {
    if (entry.id === before) break;
    if (entry.kind !== "user" || entry.state !== "sent") continue;

    const reply = entries
      .slice(index + 1)
      .find((next) => next.kind === "reply" && next.replyTo === entry.id);

    if (reply?.kind !== "reply" || !HEARD.has(reply.turn.status)) continue;

    const ids = shownProductIds(reply.turn);

    pairs.push([
      { role: "user", text: entry.text.slice(0, ASSISTANT_LIMITS.historyEntryChars) },
      {
        role: "assistant",
        text: assistantText(reply.turn),
        ...(ids.length > 0 ? { shownProductIds: ids } : {}),
      },
    ]);
  }

  return pairs
    .slice(-Math.floor(ASSISTANT_LIMITS.historyMessages / 2))
    .flat();
}

/**
 * The request for one message.
 *
 * The cart is the one on the phone, sent so the server can say whether the
 * whole cart reaches the minimum order value. Quantities and ids only: the
 * server prices everything itself.
 */
export function turnRequest(
  conversation: Conversation,
  text: string,
  cart: readonly { product: { productId: string }; quantity: number }[],
  before?: string,
): AssistantTurnRequest {
  return {
    message: text.trim().slice(0, ASSISTANT_LIMITS.messageChars),
    history: historyFor(conversation, before),
    cart: cart.slice(0, ASSISTANT_LIMITS.cartLines).map((line) => ({
      productId: line.product.productId,
      quantity: Math.min(line.quantity, ASSISTANT_LIMITS.lineQuantity),
    })),
  };
}

/** Offered beside the greeting, before anything has been asked. */
const OPENING_CHIPS: AssistantChip[] = [
  "reorder_last_order",
  "last_order_status",
  "browse_products",
];

/**
 * The quick replies to show under the conversation now.
 *
 * None while waiting or after a failure: the only sensible next step then is
 * the reply, or trying again.
 */
export function latestChips(
  conversation: Conversation,
  cartHasLines: boolean,
): AssistantChip[] {
  const last = conversation.entries.at(-1);

  if (last?.kind === "reply") return last.turn.chips;
  if (last?.kind === "greeting") {
    return cartHasLines ? ["review_cart", ...OPENING_CHIPS] : OPENING_CHIPS;
  }

  return [];
}

/**
 * The reply whose cart card carries the button to the Cart screen.
 *
 * Only the newest. An older card shows the cart as it was then, and a button
 * under it would invite the client to act on a cart that has since changed.
 */
export function latestProposalReplyId(conversation: Conversation): string | undefined {
  for (let i = conversation.entries.length - 1; i >= 0; i -= 1) {
    const entry = conversation.entries[i];
    if (entry?.kind === "reply" && entry.turn.cartProposal) return entry.id;
  }

  return undefined;
}

/** What a failed send was, for the line under the message. */
export function turnFailureOf(error: unknown): TurnFailure {
  if (error instanceof ApiError) {
    if (error.code === "offline" || error.code === "timeout" || error.code === "malformed") {
      return { kind: error.code };
    }
    return { kind: "server", message: error.message };
  }

  return { kind: "server", message: FALLBACK_MESSAGE };
}

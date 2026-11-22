import type { AssistantTurn } from "@app/contracts";
import { scriptedTurn } from "@/lib/data/assistant-fake";
import {
  INITIAL_CONVERSATION,
  conversationReducer,
  turnRequest,
  type Conversation,
  type ConversationAction,
} from "@/lib/assistant/conversation";

/**
 * Conversations for the dev screen list, so every state of the Acme Assistant
 * can be looked at without waiting for one to happen.
 *
 * Built by running the stand-in through the real conversation reducer, so a
 * transcript is exactly what a client would see after the same messages.
 * Shown inert: nothing here touches the real cart or the real conversation.
 */
export const ASSISTANT_STATES = [
  "live",
  "transcript",
  "typing",
  "failed-offline",
  "failed-timeout",
  "limited",
  "unavailable",
] as const;

export type AssistantState = (typeof ASSISTANT_STATES)[number];

const LIMITED: AssistantTurn = {
  status: "limited",
  blocks: [
    { kind: "notice", code: "limit_reached" },
    { kind: "notice", code: "see_contact" },
  ],
  chips: ["contact_acme"],
};

const UNAVAILABLE: AssistantTurn = {
  status: "unavailable",
  blocks: [
    { kind: "notice", code: "unavailable" },
    { kind: "notice", code: "see_contact" },
  ],
  chips: ["contact_acme"],
};

/** Plays messages through the stand-in, one after another. */
function play(messages: string[]): Conversation {
  let state = INITIAL_CONVERSATION;
  let cart: { product: { productId: string }; quantity: number }[] = [];

  messages.forEach((message, index) => {
    const turn = scriptedTurn(turnRequest(state, message, cart));
    state = conversationReducer(state, { type: "sent", id: `u${index}`, text: message });
    state = conversationReducer(state, {
      type: "answered",
      userId: `u${index}`,
      id: `r${index}`,
      turn,
    });
    for (const line of turn.cartProposal?.lines ?? []) {
      cart = [
        ...cart.filter((held) => held.product.productId !== line.product.productId),
        { product: line.product, quantity: line.quantity },
      ];
    }
  });

  return state;
}

const after = (state: Conversation, ...actions: ConversationAction[]) =>
  actions.reduce(conversationReducer, state);

export function devConversation(
  state: Exclude<AssistantState, "live">,
): { conversation: Conversation; pending: boolean } {
  switch (state) {
    case "transcript":
      return {
        conversation: play([
          "What's my price for chicken?",
          "add 2 whole chicken",
          "Where is my last order?",
          "Who is my account manager?",
          "What's the weather tomorrow?",
        ]),
        pending: false,
      };

    case "typing":
      return {
        conversation: after(play(["What's my price for chicken?"]), {
          type: "sent",
          id: "waiting",
          text: "add 2 whole chicken",
        }),
        pending: true,
      };

    case "failed-offline":
    case "failed-timeout":
      return {
        conversation: after(
          INITIAL_CONVERSATION,
          { type: "sent", id: "lost", text: "Reorder my last order" },
          {
            type: "failed",
            userId: "lost",
            failure: { kind: state === "failed-offline" ? "offline" : "timeout" },
          },
        ),
        pending: false,
      };

    case "limited":
    case "unavailable":
      return {
        conversation: after(
          INITIAL_CONVERSATION,
          { type: "sent", id: "asked", text: "Where is my last order?" },
          {
            type: "answered",
            userId: "asked",
            id: "answer",
            turn: state === "limited" ? LIMITED : UNAVAILABLE,
          },
        ),
        pending: false,
      };
  }
}

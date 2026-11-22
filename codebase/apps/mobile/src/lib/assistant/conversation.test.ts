import { describe, expect, it } from "vitest";
import {
  assistantTurnRequestSchema,
  type AssistantTurn,
  type ClientProductRow,
} from "@app/contracts";
import { ApiError } from "@/lib/api/failure";
import {
  INITIAL_CONVERSATION,
  canRetry,
  conversationReducer,
  historyFor,
  latestChips,
  latestProposalReplyId,
  pendingUserId,
  turnFailureOf,
  turnRequest,
  type Conversation,
  type ConversationAction,
} from "./conversation";

const product = (productId: string): ClientProductRow => ({
  productId,
  code: productId.toUpperCase(),
  name: `Product ${productId}`,
  packing: "1 x 1kg",
  unit: "kg",
  basePriceFils: 1_000,
  clientPriceFils: 1_000,
  isCustomPrice: false,
  division: "Acme Frozen",
  category: "Spices & Nuts",
  brand: "Acme",
});

const turn = (overrides: Partial<AssistantTurn> = {}): AssistantTurn => ({
  status: "ok",
  blocks: [{ kind: "text", text: "Here is your price for that." }],
  chips: ["review_cart"],
  ...overrides,
});

const run = (...actions: ConversationAction[]): Conversation =>
  actions.reduce(conversationReducer, INITIAL_CONVERSATION);

/** A message and its reply, with ids derived from n. */
const exchange = (n: number, reply: AssistantTurn = turn()): ConversationAction[] => [
  { type: "sent", id: `u${n}`, text: `message ${n}` },
  { type: "answered", userId: `u${n}`, id: `r${n}`, turn: reply },
];

describe("the greeting", () => {
  it("is all a new conversation holds, and is never sent as history", () => {
    expect(INITIAL_CONVERSATION.entries).toEqual([{ id: "greeting", kind: "greeting" }]);
    // An empty history is what makes the server add its "saved" notice.
    expect(historyFor(INITIAL_CONVERSATION)).toEqual([]);
  });
});

describe("what goes back as history", () => {
  it("sends an answered message and the assistant's own sentence", () => {
    expect(historyFor(run(...exchange(1)))).toEqual([
      { role: "user", text: "message 1" },
      { role: "assistant", text: "Here is your price for that." },
    ]);
  });

  it("leaves out a message that failed or is still waiting", () => {
    const state = run(
      { type: "sent", id: "u1", text: "lost" },
      { type: "failed", userId: "u1", failure: { kind: "offline" } },
      { type: "sent", id: "u2", text: "waiting" },
    );
    expect(historyFor(state)).toEqual([]);
  });

  it("leaves out exchanges the model never saw", () => {
    const state = run(
      ...exchange(1, turn({ status: "limited", blocks: [{ kind: "notice", code: "limit_reached" }] })),
      ...exchange(2, turn({ status: "unavailable", blocks: [{ kind: "notice", code: "unavailable" }] })),
    );
    expect(historyFor(state)).toEqual([]);
  });

  it("keeps a refusal, which the model did produce", () => {
    const refused = turn({ status: "refused", blocks: [{ kind: "notice", code: "off_topic" }] });
    expect(historyFor(run(...exchange(1, refused)))).toHaveLength(2);
  });

  it("sends an empty sentence for a reply that was cards alone, never the app's notice copy", () => {
    const cardsOnly = turn({
      blocks: [
        { kind: "product", product: product("a") },
        { kind: "notice", code: "conversation_saved" },
      ],
    });
    const [, assistant] = historyFor(run(...exchange(1, cardsOnly)));
    expect(assistant).toEqual({ role: "assistant", text: "", shownProductIds: ["a"] });
  });

  it("lists the products shown, cards first, then the cart lines, once each", () => {
    const reply = turn({
      blocks: [
        { kind: "product", product: product("a") },
        { kind: "product", product: product("b") },
      ],
      cartProposal: {
        lines: [
          { product: product("b"), quantity: 2 },
          { product: product("c"), quantity: 1 },
        ],
        unavailable: [],
        totals: { subtotalFils: 3_000, vatFils: 150, totalFils: 3_150 },
        meetsMinimum: false,
        shortfallFils: 27_000,
      },
    });
    const [, assistant] = historyFor(run(...exchange(1, reply)));
    expect(assistant?.shownProductIds).toEqual(["a", "b", "c"]);
  });

  it("caps the products shown at the contract's limit", () => {
    const many = turn({
      blocks: Array.from({ length: 25 }, (_, i) => ({
        kind: "product" as const,
        product: product(`p${i}`),
      })),
    });
    const [, assistant] = historyFor(run(...exchange(1, many)));
    expect(assistant?.shownProductIds).toHaveLength(20);
  });

  it("keeps the newest eight messages, always starting with the client's", () => {
    const state = run(...[1, 2, 3, 4, 5, 6].flatMap((n) => exchange(n)));
    const history = historyFor(state);
    expect(history).toHaveLength(8);
    expect(history[0]).toEqual({ role: "user", text: "message 3" });
    expect(history.at(-1)?.role).toBe("assistant");
  });

  it("stops before a given message, so a retry carries the history it had", () => {
    const state = run(...exchange(1), ...exchange(2));
    expect(historyFor(state, "u2")).toHaveLength(2);
  });
});

describe("the request", () => {
  it("passes the contract's own schema", () => {
    const state = run(...exchange(1));
    const request = turnRequest(state, "  add 5 capers  ", [
      { product: { productId: "a" }, quantity: 3 },
    ]);
    expect(assistantTurnRequestSchema.safeParse(request).success).toBe(true);
    expect(request.message).toBe("add 5 capers");
    expect(request.cart).toEqual([{ productId: "a", quantity: 3 }]);
  });
});

describe("sending, failing and trying again", () => {
  it("has one message waiting at a time, then none once answered", () => {
    const waiting = run({ type: "sent", id: "u1", text: "hi" });
    expect(pendingUserId(waiting)).toBe("u1");
    expect(pendingUserId(conversationReducer(waiting, exchange(1)[1]!))).toBeUndefined();
  });

  it("offers a retry only on the last message, and only once it failed", () => {
    const failed = run(
      { type: "sent", id: "u1", text: "hi" },
      { type: "failed", userId: "u1", failure: { kind: "timeout" } },
    );
    expect(canRetry(failed, "u1")).toBe(true);

    const movedOn = conversationReducer(failed, { type: "sent", id: "u2", text: "next" });
    expect(canRetry(movedOn, "u1")).toBe(false);
  });

  it("puts a retried message back to waiting and drops its failure", () => {
    const state = run(
      { type: "sent", id: "u1", text: "hi" },
      { type: "failed", userId: "u1", failure: { kind: "offline" } },
      { type: "retried", userId: "u1" },
    );
    expect(state.entries.at(-1)).toEqual({ id: "u1", kind: "user", text: "hi", state: "sending" });
  });

  it("starts again from the greeting on reset", () => {
    expect(conversationReducer(run(...exchange(1)), { type: "reset" })).toBe(
      INITIAL_CONVERSATION,
    );
  });
});

describe("the quick replies on offer", () => {
  it("opens with three, and Review cart first when the cart has lines", () => {
    expect(latestChips(INITIAL_CONVERSATION, false)).toHaveLength(3);
    expect(latestChips(INITIAL_CONVERSATION, true)[0]).toBe("review_cart");
  });

  it("shows the latest reply's, and none while waiting or after a failure", () => {
    expect(latestChips(run(...exchange(1)), false)).toEqual(["review_cart"]);
    expect(latestChips(run({ type: "sent", id: "u1", text: "hi" }), false)).toEqual([]);
    expect(
      latestChips(
        run(
          { type: "sent", id: "u1", text: "hi" },
          { type: "failed", userId: "u1", failure: { kind: "offline" } },
        ),
        false,
      ),
    ).toEqual([]);
  });
});

describe("which cart card is live", () => {
  it("is the newest reply that proposed a cart", () => {
    const proposal = {
      lines: [{ product: product("a"), quantity: 1 }],
      unavailable: [],
      totals: { subtotalFils: 1_000, vatFils: 50, totalFils: 1_050 },
      meetsMinimum: false,
      shortfallFils: 29_000,
    };
    const state = run(
      ...exchange(1, turn({ cartProposal: proposal })),
      ...exchange(2, turn({ cartProposal: proposal })),
      ...exchange(3),
    );
    expect(latestProposalReplyId(state)).toBe("r2");
  });
});

describe("what a failure was", () => {
  it("reads the client's own failure codes and passes the API's message through", () => {
    expect(turnFailureOf(new ApiError("x", "offline"))).toEqual({ kind: "offline" });
    expect(turnFailureOf(new ApiError("x", "timeout"))).toEqual({ kind: "timeout" });
    expect(turnFailureOf(new ApiError("Signed out.", "unauthenticated"))).toEqual({
      kind: "server",
      message: "Signed out.",
    });
    expect(turnFailureOf(new SyntaxError("bad json")).kind).toBe("server");
  });
});

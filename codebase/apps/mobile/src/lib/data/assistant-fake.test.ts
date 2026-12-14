import { describe, expect, it } from "vitest";
import { assistantTurnSchema, type AssistantTurnRequest } from "@app/contracts";
import { scriptedTurn } from "./assistant-fake";
import { APPROVED_PRODUCTS } from "./fixtures/products.generated";

const ask = (message: string, extra: Partial<AssistantTurnRequest> = {}) =>
  scriptedTurn({ message, history: [], cart: [], ...extra });

const MESSAGES = [
  "What's my price for chicken?",
  "add 2 whole chicken",
  "add 2 chicken, 1 rice and 3 truffle",
  "add 3 wagyu caviar truffle",
  "Reorder my last order",
  "Where is my last order?",
  "status of AC-841205",
  "status of AC-000000",
  "What are my delivery addresses?",
  "Who is my account manager?",
  "What's the cut-off for delivery?",
  "Can you give me 10% off?",
  "What's the weather tomorrow?",
];

describe("the stand-in assistant", () => {
  it("answers every scripted path with a reply the contract accepts", () => {
    for (const message of MESSAGES) {
      expect(assistantTurnSchema.safeParse(ask(message)).success, message).toBe(true);
    }
  });

  it("never writes a figure in a sentence", () => {
    for (const message of MESSAGES) {
      for (const block of ask(message).blocks) {
        if (block.kind === "text") expect(block.text, message).not.toMatch(/\d/);
      }
    }
  });

  it("says the conversation is saved on the first reply only", () => {
    const saved = (history: AssistantTurnRequest["history"]) =>
      ask("Where is my last order?", { history }).blocks.some(
        (block) => block.kind === "notice" && block.code === "conversation_saved",
      );

    expect(saved([])).toBe(true);
    expect(saved([{ role: "user", text: "hi" }, { role: "assistant", text: "" }])).toBe(false);
  });

  it("raises a quantity below the minimum, and says so", () => {
    const product = APPROVED_PRODUCTS.find((candidate) => (candidate.moq ?? 1) > 2);
    if (!product) return;

    const turn = ask(`add 1 ${product.name}`);
    const line = turn.cartProposal?.lines.find(
      (candidate) => candidate.product.productId === product.productId,
    );

    expect(line?.quantity).toBe(product.moq);
    expect(line?.raisedFrom).toBe(1);
    expect(turn.blocks).toContainEqual({ kind: "notice", code: "moq_raised" });
  });

  it("adds to a line already in the cart and never lowers it", () => {
    const product = APPROVED_PRODUCTS.find((candidate) => (candidate.moq ?? 1) === 1);
    if (!product) return;

    const turn = ask(`add 2 ${product.name}`, {
      cart: [{ productId: product.productId, quantity: 7 }],
    });
    const line = turn.cartProposal?.lines.find(
      (candidate) => candidate.product.productId === product.productId,
    );

    expect(line?.quantity).toBe(9);
  });

  it("records the raise from the cart's quantity plus the request, as the server does", () => {
    const product = APPROVED_PRODUCTS.find((candidate) => (candidate.moq ?? 1) >= 6);
    if (!product) return;

    // 4 held, 1 more asked for: the line was asked to hold 5.
    const turn = ask(`add 1 ${product.name}`, {
      cart: [{ productId: product.productId, quantity: 4 }],
    });
    const line = turn.cartProposal?.lines.find(
      (candidate) => candidate.product.productId === product.productId,
    );

    expect(line?.quantity).toBe(product.moq);
    expect(line?.raisedFrom).toBe(5);
  });

  it("answers a cut-off question with Contact Acme, not with pricing", () => {
    const turn = ask("What's the cut-off for delivery?");
    expect(turn.blocks).toContainEqual({ kind: "notice", code: "see_contact" });
    expect(turn.blocks.some((block) => block.kind === "account")).toBe(false);
  });

  it("shows Acme's contact details on a card when asked how to reach Acme", () => {
    const turn = ask("Can I message you on WhatsApp?");
    const card = turn.blocks.find((block) => block.kind === "contact");
    expect(card?.kind === "contact" && card.points.some((point) => point.kind === "whatsapp")).toBe(
      true,
    );
    expect(turn.blocks).not.toContainEqual({ kind: "notice", code: "see_contact" });
  });

  it("refuses what is not about Acme orders and products", () => {
    const turn = ask("What's the weather tomorrow?");
    expect(turn.status).toBe("refused");
    expect(turn.blocks).toContainEqual({ kind: "notice", code: "off_topic" });
  });
});

import { describe, expect, it } from "vitest";
import {
  assistantChipSchema,
  assistantNoticeCodeSchema,
  type AssistantTurn,
  type ClientProductRow,
} from "@app/contracts";
import { CHIPS, allCopy, greeting, moqLines, noticeText } from "./copy";

const product = (name: string, moq?: number): ClientProductRow => ({
  productId: name,
  code: name,
  name,
  packing: "1 x 1kg",
  unit: "kg",
  basePriceFils: 1_000,
  clientPriceFils: 1_000,
  isCustomPrice: false,
  division: "Acme Frozen",
  category: "Spices & Nuts",
  brand: "Acme",
  ...(moq === undefined ? {} : { moq }),
});

const bare: AssistantTurn = { status: "ok", blocks: [], chips: [] };

describe("every notice and chip has words", () => {
  it("covers each notice code the contract can send", () => {
    // The two left out are drawn from the cart proposal, not worded here.
    const fromProposal = new Set(["moq_raised", "mov_shortfall"]);

    for (const code of assistantNoticeCodeSchema.options) {
      if (fromProposal.has(code)) continue;
      expect(noticeText(code, bare)?.text, code).toBeTruthy();
    }
  });

  it("covers each chip", () => {
    for (const chip of assistantChipSchema.options) {
      expect(CHIPS[chip].label, chip).toBeTruthy();
    }
  });
});

describe("the house style", () => {
  it("never uses an em dash, says branch or apologises", () => {
    for (const text of allCopy()) {
      expect(text, text).not.toMatch(/—/);
      expect(text, text).not.toMatch(/\bbranch/i);
      expect(text, text).not.toMatch(/\bsorry\b/i);
    }
  });
});

describe("the greeting", () => {
  it("names the account when it is known", () => {
    expect(greeting({ name: "Copper Pot Kitchen", code: "TST-B-0001" })).toContain(
      "Copper Pot Kitchen account (TST-B-0001)",
    );
  });

  it("still reads as a sentence without one", () => {
    expect(greeting(null)).toMatch(/^Good to see you\. Ask about/);
  });
});

describe("a raised minimum", () => {
  const proposalOf = (lines: Parameters<typeof moqLines>[0]["lines"]) => ({
    lines,
    unavailable: [],
    totals: { subtotalFils: 9_000, vatFils: 450, totalFils: 9_450 },
    meetsMinimum: false,
    shortfallFils: 21_000,
  });

  it("is one sentence per raised line, naming what was asked and what the line holds", () => {
    const lines = moqLines(
      proposalOf([
        { product: product("Whole Chicken", 6), quantity: 6, raisedFrom: 2 },
        { product: product("Capers"), quantity: 3 },
      ]),
    );
    expect(lines).toEqual(["The minimum for Whole Chicken is 6, so I've raised it from 2 to 6."]);
  });

  it("counts what the cart already held, not only this message's amount", () => {
    // 4 in the cart, 1 more asked for: the client asked for 5, and 2 were added.
    const lines = moqLines(
      proposalOf([{ product: product("Whole Chicken", 6), quantity: 6, raisedFrom: 5 }]),
    );
    expect(lines).toEqual(["The minimum for Whole Chicken is 6, so I've raised it from 5 to 6."]);
  });
});

describe("a replaced sentence", () => {
  it("says less when there are cards to look at", () => {
    const withCards: AssistantTurn = {
      ...bare,
      blocks: [{ kind: "product", product: product("Capers") }],
    };
    expect(noticeText("fallback", withCards)?.text).toBe("Here is what I found.");
    expect(noticeText("fallback", bare)?.text).toMatch(/^I couldn't answer that/);
  });
});

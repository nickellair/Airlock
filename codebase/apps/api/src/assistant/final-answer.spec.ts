import { describe, expect, it } from "vitest";
import { proseProblem } from "./final-answer.js";

/**
 * The check on the assistant's own sentences.
 *
 * Every figure a client sees is put in a card by the API. So a sentence has
 * no business containing one, and any sentence that does is rejected whole.
 * This is what makes "never makes up a price" a property of the code and not
 * a request made of a language model.
 */
describe("proseProblem", () => {
  it.each([
    "Here is your price for chicken breast.",
    "That is not on your approved list.",
    "I have added those to your cart. Shall I leave the rest as it is?",
    "Here is the second one you asked about.",
    "",
  ])("accepts %j", (text) => {
    expect(proseProblem(text)).toBeNull();
  });

  it.each([
    ["Chicken breast is AED 99.00 per carton.", "digit"],
    ["Your order is SO-12345.", "digit"],
    ["It comes to about three hundred dirhams.", "number_word"],
    ["I can give you ten percent off.", "number_word"],
    ["That costs a few dirhams more.", "money_word"],
    ["I can offer a discount on that.", "money_word"],
    ["Your reference starts with AC- as usual.", "reference"],
    ["Your order has been delivered.", "status_word"],
    ["Your order has been placed.", "status_word"],
    ["That order was cancelled.", "status_word"],
    ["It is free for you today.", "money_word"],
    ["I have added a couple of those.", "number_word"],
    ["That comes to a third off.", "number_word"],
    ["About two thirds of it is there.", "number_word"],
    ["Cela fait trois cents dirhams. Это триста.", "not_english"],
    ["It was dispatched this morning.", "status_word"],
    ["Here is your invoice number.", "retired_word"],
    ["The picklist is ready.", "retired_word"],
  ])("rejects %j as %s", (text, problem) => {
    expect(proseProblem(text)).toBe(problem);
  });

  it("rejects a sentence too long to be one", () => {
    expect(proseProblem("Here you are. ".repeat(60))).toBe("too_long");
  });

  it("rejects a digit in any script", () => {
    expect(proseProblem("That is ٩٩ per carton.")).toBe("digit");
  });
});

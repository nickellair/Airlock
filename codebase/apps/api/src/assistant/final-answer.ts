import { z } from "zod";

/**
 * What the model hands back as its answer, and the check on its sentence.
 *
 * The answer is a structure, not prose with figures in it: a short sentence,
 * the references of the cards to show, and the quick replies to offer. The
 * API turns the references into cards from what the lookups returned. A
 * reference the lookups never produced is simply not shown.
 */
export const finalAnswerSchema = z.object({
  /** `off_topic` is the model saying the question is not about Acme orders. */
  intent: z.enum(["answer", "off_topic"]),
  text: z.string().max(600),
  show: z.array(z.string()).max(16),
  chips: z.array(z.string()).max(4),
});
export type FinalAnswer = z.infer<typeof finalAnswerSchema>;

/** The same shape as JSON Schema, for a provider that enforces one. */
export const FINAL_ANSWER_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["intent", "text", "show", "chips"],
  properties: {
    intent: { type: "string", enum: ["answer", "off_topic"] },
    text: { type: "string" },
    show: { type: "array", items: { type: "string" } },
    chips: { type: "array", items: { type: "string" } },
  },
} as const;

export type ProseProblem =
  | "digit"
  | "number_word"
  | "money_word"
  | "reference"
  | "status_word"
  | "retired_word";

/**
 * "One" and "first" are left out on purpose: "the second one" and "this one"
 * are how people point at a card, and neither states an amount.
 */
const NUMBER_WORDS =
  /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|dozen|half|double|triple)s?\b/i;

const MONEY_WORDS = /\b(aed|dhs?|dirhams?|fils|percent|discounts?|discounted)\b|%/i;

/** An order or sales order reference, with or without its number. */
const REFERENCES = /\b(acme|so)\s?-/i;

/**
 * The names of the steps an order moves through after it is placed.
 *
 * An order's status is a fact from the database and belongs on its card. A
 * sentence saying "delivered" beside a card that says "Acknowledged" would be
 * the assistant stating a status of its own.
 */
const STATUS_WORDS = /\b(acknowledged|dispatched|delivered)\b/i;

/** Picklist and invoice numbers were removed from the product entirely. */
const RETIRED_WORDS = /\b(invoices?|picklists?)\b/i;

/**
 * Why a sentence may not be shown, or null when it may.
 *
 * Fail-closed and deliberately blunt. It does not try to tell a harmless
 * number from a price: no sentence needs either, because every figure has a
 * card. A sentence that trips this is replaced, and the cards still stand.
 */
export function proseProblem(text: string): ProseProblem | null {
  if (/\p{N}/u.test(text)) return "digit";
  if (NUMBER_WORDS.test(text)) return "number_word";
  if (MONEY_WORDS.test(text)) return "money_word";
  if (REFERENCES.test(text)) return "reference";
  if (STATUS_WORDS.test(text)) return "status_word";
  if (RETIRED_WORDS.test(text)) return "retired_word";
  return null;
}

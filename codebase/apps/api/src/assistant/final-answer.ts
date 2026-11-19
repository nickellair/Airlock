import { ASSISTANT_LIMITS } from "@app/contracts";
import { z } from "zod";

/**
 * What the model hands back as its answer, and the check on its sentence.
 *
 * The answer is a structure, not prose with figures in it: a short sentence,
 * the references of the cards to show, and the quick replies to offer. The
 * API turns the references into cards from what the lookups returned. A
 * reference the lookups never produced is simply not shown.
 */
export const MAX_CARDS = 16;
export const MAX_CHIPS = 3;

/**
 * A sentence longer than this is not a sentence introducing some cards. The
 * figure is the contract's, because the app sends replies back as history.
 */
export const MAX_TEXT_CHARS = ASSISTANT_LIMITS.replyTextChars;

export const finalAnswerSchema = z.object({
  /** `off_topic` is the model saying the question is not about Acme orders. */
  intent: z.enum(["answer", "off_topic"]),
  text: z.string(),
  /**
   * Trimmed to a length, never refused for one. A model that lists one card
   * too many has still chosen cards worth showing, and refusing the whole
   * answer for it would leave the client with a sentence and nothing under it.
   */
  show: z.array(z.string()).transform((refs) => refs.slice(0, MAX_CARDS)),
  chips: z.array(z.string()).transform((chips) => chips.slice(0, MAX_CHIPS)),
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
  | "retired_word"
  | "not_english"
  | "too_long";

/**
 * "One" and "first" are left out on purpose: "the second one" and "this one"
 * are how people point at a card, and neither states an amount.
 */
const NUMBER_WORDS =
  /\b(zero|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|dozen|couple|half|quarter|twice|double|triple)s?\b/i;

/**
 * A fraction said as an amount: "a third off", "two thirds of it". The bare
 * ordinals stay allowed, because "the third one" points at a card.
 */
const FRACTIONS =
  /\b(a|one|two|three|four)\s+(third|fourth|fifth|sixth|eighth|tenth)s?\b|\b(third|fourth|fifth|sixth|eighth|tenth)s?\s+(off|less|more)\b/i;

const MONEY_WORDS =
  /\b(aed|dhs?|dirhams?|fils|percent|discounts?|discounted|free|cheaper|cheapest)\b|%/i;

/** An order or sales order reference, with or without its number. */
const REFERENCES = /\b(acme|so)\s?-/i;

/**
 * Words that say what state an order is in.
 *
 * An order's status is a fact from the database and belongs on its card. A
 * sentence saying "delivered" beside a card that says "Acknowledged" would be
 * the assistant stating a status of its own. "Placed" is here too, and for a
 * second reason: the assistant never places an order, so it has no occasion
 * to say that one has been.
 */
const STATUS_WORDS =
  /\b(placed|acknowledged|dispatched|shipped|delivered|confirmed|cancell?ed|rejected)\b/i;

/**
 * Any letter that is not Latin script.
 *
 * The assistant answers in English. Every check here reads English words, so
 * a sentence in another language could say "three hundred dirhams" and pass.
 * Refusing the script closes that, at the cost of nothing the product does.
 */
const NON_LATIN_LETTER = /[^\P{L}\p{Script=Latin}]/u;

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
  if (text.length > MAX_TEXT_CHARS) return "too_long";
  if (/\p{N}/u.test(text)) return "digit";
  if (NON_LATIN_LETTER.test(text)) return "not_english";
  if (NUMBER_WORDS.test(text) || FRACTIONS.test(text)) return "number_word";
  if (MONEY_WORDS.test(text)) return "money_word";
  if (REFERENCES.test(text)) return "reference";
  if (STATUS_WORDS.test(text)) return "status_word";
  if (RETIRED_WORDS.test(text)) return "retired_word";
  return null;
}

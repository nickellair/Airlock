import {
  assistantChipSchema,
  assistantTurnSchema,
  type AssistantBlock,
  type AssistantNoticeCode,
  type AssistantTurn,
} from "@app/contracts";
import type { FinalAnswer } from "./final-answer.js";
import type { TurnTools } from "./turn-tools.js";

/** Notices the model may ask for by reference, whatever the lookups returned. */
const NOTICES_ON_REQUEST: Record<string, AssistantNoticeCode> = {
  "notice:not_on_list": "not_on_list",
  "notice:see_contact": "see_contact",
};

const notice = (code: AssistantNoticeCode): AssistantBlock => ({ kind: "notice", code });

/**
 * Builds the turn the app receives.
 *
 * The model's part is the sentence and the choice of cards. Everything a card
 * says was put in `tools.blocks` by a lookup, and a reference with no block
 * behind it is dropped without comment, so the model cannot conjure a card.
 *
 * What depends on the cart is never left to the model to mention. If a
 * proposal exists it is attached, and the notices that go with it (a quantity
 * raised to its minimum, a cart below the minimum order value, an item that
 * can no longer be ordered) are added here from the proposal itself.
 *
 * `text` is null when the sentence was rejected and could not be repaired.
 * The cards still stand, with a notice in place of the sentence.
 */
export function assembleTurn(input: {
  answer: Pick<FinalAnswer, "show" | "chips">;
  text: string | null;
  tools: TurnTools;
  firstTurn: boolean;
}): AssistantTurn {
  const { answer, text, tools } = input;
  const blocks: AssistantBlock[] = [];

  if (text === null) blocks.push(notice("fallback"));
  else if (tidySentence(text)) blocks.push({ kind: "text", text: tidySentence(text) });

  for (const ref of new Set(answer.show)) {
    const block = tools.blocks.get(ref);
    const requested = NOTICES_ON_REQUEST[ref];

    if (block) blocks.push(block);
    else if (requested) blocks.push(notice(requested));
  }

  const proposal = tools.proposal;

  if (proposal) {
    if (proposal.lines.some((line) => line.raisedFrom !== undefined)) {
      blocks.push(notice("moq_raised"));
    }
    if (proposal.unavailable.length > 0) blocks.push(notice("no_longer_available"));
    if (!proposal.meetsMinimum) blocks.push(notice("mov_shortfall"));
  }

  for (const code of tools.notices) blocks.push(notice(code));

  if (input.firstTurn) blocks.push(notice("conversation_saved"));

  return assistantTurnSchema.parse({
    status: "ok",
    blocks,
    ...(proposal ? { cartProposal: proposal } : {}),
    chips: answer.chips.filter((chip) => assistantChipSchema.safeParse(chip).success),
  });
}

/**
 * The model's sentence as the app may show it.
 *
 * The product's copy never uses an em dash, and the model's sentence is shown
 * as copy, so one the model writes becomes a comma. It changes punctuation
 * only: the sentence has already passed the check for figures, and nothing
 * here can add a word.
 */
export function tidySentence(text: string): string {
  return text
    .replace(/\s*\u2014\s*/g, ", ")
    .replace(/,\s*,/g, ",")
    .trim();
}

/**
 * A turn that was accepted is kept, whatever it ended as, so the first reply
 * of a conversation says so even when it is a refusal or an apology.
 */
const savedNotice = (firstTurn: boolean): AssistantBlock[] =>
  firstTurn ? [notice("conversation_saved")] : [];

/** The reply to a question that is not about Acme orders or products. */
export function offTopicTurn(firstTurn = false): AssistantTurn {
  return {
    status: "refused",
    blocks: [notice("off_topic"), ...savedNotice(firstTurn)],
    chips: [],
  };
}

/** The reply when the model cannot be reached or did not answer in time. */
export function unavailableTurn(firstTurn = false): AssistantTurn {
  return {
    status: "unavailable",
    blocks: [notice("unavailable"), notice("see_contact"), ...savedNotice(firstTurn)],
    chips: ["contact_acme"],
  };
}

/** The reply once the day's messages are used up. */
export function limitedTurn(): AssistantTurn {
  return {
    status: "limited",
    blocks: [notice("limit_reached"), notice("see_contact")],
    chips: ["contact_acme"],
  };
}

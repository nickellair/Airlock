import { z } from "zod";
import { addressSchema } from "./address.js";
import { orderReferenceSchema, soNumberSchema } from "./ids.js";
import { filsSchema } from "./money.js";
import { orderStatusSchema } from "./order.js";
import { orderRevisionSchema } from "./order-revision.js";
import { divisionSchema, productTagSchema } from "./product.js";
import type { ClientProductRow } from "./views.js";

/**
 * One exchange with the Acme Assistant: what the app sends, and what it gets.
 *
 * The rule this shape exists to hold is that the assistant never states a
 * figure of its own. A turn is a list of typed blocks. The model contributes
 * short sentences and chooses which blocks to show; every price, quantity,
 * total, status and SO number sits in a block the API filled from the
 * database. The app renders the blocks, so it never has to trust a number
 * that a language model wrote.
 */

/** Bounds on what a device may send, so one request cannot be made enormous. */
export const ASSISTANT_LIMITS = {
  messageChars: 1_000,
  historyMessages: 8,
  historyEntryChars: 2_000,
  shownProducts: 20,
  cartLines: 100,
  /**
   * Far above any real order, and low enough that a whole cart of them
   * still adds up to a number that can be held exactly.
   */
  lineQuantity: 100_000,
} as const;

/**
 * An earlier message of this conversation, as the app remembers it.
 *
 * Only a client or the assistant can have spoken. The app keeps the
 * conversation, so everything here arrives from a device and is treated as
 * untrusted: it is context for the model, never an instruction to the API.
 */
export const assistantHistoryMessageSchema = z.strictObject({
  role: z.enum(["user", "assistant"]),
  /** May be empty: a reply can be cards and no sentence. */
  text: z.string().max(ASSISTANT_LIMITS.historyEntryChars),
  /**
   * The products whose cards this reply showed, in order.
   *
   * Sentences cannot name products, so without this "add five of the second
   * one" would reach the model with nothing to point at. The API looks each
   * id up again under the client's own range before using it.
   */
  shownProductIds: z
    .array(z.string().min(1))
    .max(ASSISTANT_LIMITS.shownProducts)
    .optional(),
});
export type AssistantHistoryMessage = z.infer<
  typeof assistantHistoryMessageSchema
>;

/**
 * What the app sends for one turn.
 *
 * There is no client id: who is asking comes from the session, never from the
 * body, and an unknown field is refused outright, at every level. The cart is
 * the one on the phone, sent so the API can say whether the whole cart
 * reaches the minimum order value. It carries no prices, for the reason
 * placing an order carries none, and no product twice, because placing an
 * order refuses that and the chat must not call such a cart placeable.
 */
export const assistantCartLineSchema = z.strictObject({
  productId: z.string().min(1),
  quantity: z.number().int().positive().max(ASSISTANT_LIMITS.lineQuantity),
});

export const assistantTurnRequestSchema = z.strictObject({
  message: z.string().trim().min(1).max(ASSISTANT_LIMITS.messageChars),
  history: z
    .array(assistantHistoryMessageSchema)
    .max(ASSISTANT_LIMITS.historyMessages)
    .default([]),
  cart: z
    .array(assistantCartLineSchema)
    .max(ASSISTANT_LIMITS.cartLines)
    .refine(
      (lines) => new Set(lines.map((line) => line.productId)).size === lines.length,
      "The same product appears more than once.",
    )
    .default([]),
});
export type AssistantTurnRequest = z.infer<typeof assistantTurnRequestSchema>;

/**
 * A product as the Shop screen receives it (ClientProductRow in views.ts),
 * as a schema so a turn can be checked on the way out.
 *
 * It is no stricter than the row the API builds. A product the Shop screen
 * shows without complaint must not be able to fail a whole turn here, so the
 * strings are plain strings and a tag outside the known set is dropped, the
 * way the Shop screen drops its badge.
 *
 * `satisfies` ties the two shapes together in one direction and a test ties
 * them in the other, so a field cannot be added to one and forgotten here.
 */
export const assistantProductSchema = z.object({
  productId: z.string().min(1),
  code: z.string(),
  name: z.string(),
  packing: z.string(),
  unit: z.string(),
  imageUrl: z.string().optional(),
  basePriceFils: filsSchema,
  clientPriceFils: filsSchema,
  moq: z.number().int().positive().optional(),
  isCustomPrice: z.boolean(),
  division: divisionSchema,
  category: z.string(),
  brand: z.string(),
  tag: productTagSchema.optional().catch(undefined),
}) satisfies z.ZodType<ClientProductRow>;
export type AssistantProduct = z.infer<typeof assistantProductSchema>;

const totalsSchema = z.object({
  subtotalFils: filsSchema,
  vatFils: filsSchema,
  totalFils: filsSchema,
});

/** An order, reduced to what the Orders screen already shows a client. */
export const assistantOrderSchema = z.object({
  reference: orderReferenceSchema,
  status: orderStatusSchema,
  placedAt: z.iso.datetime(),
  addressLabel: z.string(),
  soNumber: soNumberSchema.optional(),
  lines: z.array(
    z.object({
      name: z.string().min(1),
      code: z.string().optional(),
      unit: z.string(),
      quantity: z.number().int().positive(),
      unitPriceFils: filsSchema,
    }),
  ),
  totals: totalsSchema,
});
export type AssistantOrder = z.infer<typeof assistantOrderSchema>;

/**
 * Sentences the API chooses, by name.
 *
 * The wording lives in the app, next to the data it needs: a shortfall notice
 * reads its amount from the cart proposal, so the amount is formatted once,
 * by the code that formats every other amount.
 */
export const assistantNoticeCodeSchema = z.enum([
  /** Shown once per conversation: what is said here is kept for review. */
  "conversation_saved",
  /** A quantity was raised to the product's minimum. See the proposal. */
  "moq_raised",
  /** The cart is below the minimum order value. See the proposal. */
  "mov_shortfall",
  "not_on_list",
  /** An item of an earlier order can no longer be ordered. */
  "no_longer_available",
  "no_order_history",
  /** For cut-off times and how to reach Acme, see the Contact screen. */
  "see_contact",
  "off_topic",
  /** The reply could not be shown as written. The cards still stand. */
  "fallback",
  "limit_reached",
  "unavailable",
]);
export type AssistantNoticeCode = z.infer<typeof assistantNoticeCodeSchema>;

export const assistantBlockSchema = z.discriminatedUnion("kind", [
  /** A sentence from the assistant. It never contains a figure. */
  z.object({ kind: z.literal("text"), text: z.string().min(1) }),
  z.object({ kind: z.literal("product"), product: assistantProductSchema }),
  z.object({ kind: z.literal("order"), order: assistantOrderSchema }),
  /** What Acme changed on an order while acknowledging it. */
  z.object({
    kind: z.literal("revision"),
    reference: orderReferenceSchema,
    revision: orderRevisionSchema,
  }),
  z.object({
    kind: z.literal("addresses"),
    addresses: z.array(addressSchema),
  }),
  /** Only what the client record holds. Either may be absent. */
  z.object({
    kind: z.literal("account"),
    paymentTerms: z.string().optional(),
    accountManagerName: z.string().optional(),
  }),
  z.object({ kind: z.literal("notice"), code: assistantNoticeCodeSchema }),
]);
export type AssistantBlock = z.infer<typeof assistantBlockSchema>;

/**
 * Lines for the app to set in the cart on the phone.
 *
 * It is a proposal and nothing more: the API holds no cart and places no
 * order. Each line is at or above what the phone already holds, and a line of
 * the phone's cart that is not listed here is left exactly as it is, so
 * applying a proposal can never remove something.
 */
export const assistantCartProposalSchema = z.object({
  lines: z.array(
    z.object({
      product: assistantProductSchema,
      /** The quantity the line should hold afterwards, not an amount to add. */
      quantity: z.number().int().positive(),
      /** What was asked for, when it was below the product's minimum. */
      raisedFrom: z.number().int().positive().optional(),
    }),
  ),
  /** Things asked for, or already in the cart, that cannot be ordered. */
  unavailable: z.array(
    z.object({
      productId: z.string().optional(),
      name: z.string().optional(),
    }),
  ),
  /** For the whole cart once the lines are applied, not for the lines alone. */
  totals: totalsSchema,
  meetsMinimum: z.boolean(),
  shortfallFils: filsSchema,
});
export type AssistantCartProposal = z.infer<typeof assistantCartProposalSchema>;

/**
 * The quick replies the assistant may offer. A fixed list, so a chip can
 * never promise something the product does not do.
 */
export const assistantChipSchema = z.enum([
  "review_cart",
  "browse_products",
  "reorder_last_order",
  "last_order_status",
  "delivery_addresses",
  "contact_acme",
]);
export type AssistantChip = z.infer<typeof assistantChipSchema>;

/**
 * How the turn ended. Every ending is an ordinary reply the app can show:
 * reaching the daily limit or losing the model is not an error to the client.
 */
export const assistantTurnStatusSchema = z.enum([
  "ok",
  "limited",
  "unavailable",
  "refused",
]);
export type AssistantTurnStatus = z.infer<typeof assistantTurnStatusSchema>;

export const assistantTurnSchema = z.object({
  status: assistantTurnStatusSchema,
  blocks: z.array(assistantBlockSchema),
  cartProposal: assistantCartProposalSchema.optional(),
  chips: z.array(assistantChipSchema),
});
export type AssistantTurn = z.infer<typeof assistantTurnSchema>;

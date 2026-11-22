import type { StatusTone } from "@app/contracts";

/**
 * The Acme palette, ported from prototype/src/app/globals.css (@theme block) and
 * wiki/product/06-look-and-feel.md.
 *
 * This file and its siblings in src/theme/ are the ONLY place a colour literal
 * may appear. scripts/check-tokens.mjs enforces that.
 *
 * The vibe, in the wiki's words: "a five-star hotel kitchen. Deep emerald
 * green, warm gold and soft cream. Calm, confident and expensive-looking,
 * never loud." Gold is an accent — never a background flood.
 */
export const colors = {
  // --- Brand ---
  green: "#0b3d2e",
  green2: "#0f4f3b",
  greenDeep: "#072318",
  gold: "#c8a24a",
  goldDk: "#a9802f",
  goldSoft: "#e7d5a3",

  // --- Neutrals ---
  /** The customer app's background. */
  cream: "#f8f6f1",
  /** Warm grey. Used under scrolling content where cream needs contrast. */
  bg: "#f4f2ec",
  card: "#ffffff",
  ink: "#15201b",
  muted: "#7a857f",
  line: "#ece9e1",

  // --- Status (soft tinted pill + matching text) ---
  ok: "#1f7a52",
  warn: "#9a7414",
  danger: "#b5462f",
  info: "#3a6a92",

  /**
   * Ink on gold. Used 56 times in the approved design and absent from the
   * prototype's @theme block — the single most important off-token value in
   * the system. Gold CTA text, the Acme mark, the cart badge, the order bar.
   * Never plain black: black on gold reads cheap.
   */
  onGold: "#23170a",

  // --- Text on a green surface -------------------------------------------
  // `muted` is tuned for cream and disappears on green, so the green
  // surfaces carry their own muted ramp.
  /** Secondary text in a green header, e.g. the delivery area. */
  onGreenMuted: "#9fc0b1",
  /** Body copy on a green card, e.g. the Assistant card's subcopy. */
  onGreenBody: "#aecabd",
  /** Placeholder and icon inside the green search field. */
  onGreenFaint: "#8ea99c",
  /** The sign-in footer: the dimmest step that still clears WCAG AA (4.60:1
   * on `green`). Anything darker fails, which is why this is not dimmer. */
  onGreenFooter: "#8aa598",
  /** The Acme Assistant's own sentences, on the dark chat. From the prototype. */
  onGreenText: "#dce8e2",

  /** The gold gradient's end stop. Note this is NOT goldDk. */
  goldGradientEnd: "#b08a35",
  /** Outer stop of the product-thumbnail radial. */
  thumbEdge: "#f0ece2",

  /** Soft tinted backgrounds for pills and notices. */
  tint: {
    ok: "#e2f2e9",
    warn: "#faf1da",
    info: "#e7eef3",
    danger: "#f6e7e3",
    /** The Cart's "no delivery address yet" surface. */
    addressWarn: "#fffbf2",
  },

  alpha: {
    /** Hairline border on a green surface. */
    hairlineOnGreen: "rgba(255,255,255,0.12)",
    /** Input fill on a green surface. */
    fieldOnGreen: "rgba(255,255,255,0.10)",
    /** Chip fill on a green surface. */
    chipOnGreen: "rgba(255,255,255,0.12)",
    /**
     * The bottom tab bar. 94% opaque — which is why this is a plain colour
     * and not expo-blur: at 6% transparency a blur is imperceptible, and on
     * Android it would cost a BlurTargetView wrapper plus a documented bug
     * where the blur fails to update over a FlatList.
     */
    frostedBar: "rgba(255,255,255,0.94)",
    /** Gold wash behind the locked-price chip and the assistant orb. */
    goldWash: "rgba(200,162,74,0.15)",
    /** Gold border on a dark surface, e.g. the order reference block. */
    goldBorder: "rgba(200,162,74,0.30)",
    /** Panel fill on a dark surface. */
    panelOnDark: "rgba(255,255,255,0.08)",
    /** The count badge sitting on a category tile. */
    greenBadge: "rgba(11,61,46,0.90)",
    /** The client's own messages in the Acme Assistant chat. */
    goldBubble: "rgba(200,162,74,0.20)",
  },
} as const;

/**
 * Status tone -> pill colours, keyed by the contract's own StatusTone.
 *
 * Keyed by tone rather than by OrderStatus on purpose: if decision D7 collapses
 * the flow to two statuses, ORDER_STATUS_FLOW shrinks and nothing here needs
 * touching. A Record<OrderStatus, ...> would be a second place to remember.
 */
export const toneColors: Record<StatusTone, { fg: string; bg: string }> = {
  warn: { fg: colors.warn, bg: colors.tint.warn },
  ok: { fg: colors.ok, bg: colors.tint.ok },
  info: { fg: colors.info, bg: colors.tint.info },
  /**
   * The closed order: "Deep green with a tick" in the look-and-feel table, and
   * the only filled pill in the app.
   *
   * Inverting figure and ground is what distinguishes it, not the hue. A
   * second, deeper shade of green against the same pale tint would read as the
   * same pill in a glance, in greyscale and to a deuteranope, which is how
   * Acknowledged and Delivered came to look alike in the first place.
   */
  done: { fg: colors.card, bg: colors.green },
};

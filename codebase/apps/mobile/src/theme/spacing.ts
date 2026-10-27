/**
 * Spacing and radii, measured from the approved design.
 *
 * The radius scale is from prototype/acme-premium-design/SKILL.md: "cards 15px,
 * buttons/inputs 12-14px, chips/pills 30px, icon buttons 11px, bottom sheets
 * 26px top corners". The 54px phone-frame radius is deliberately absent — it
 * was web device simulation.
 */
export const space = {
  /** The standard screen gutter. */
  screen: 14,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

export const radii = {
  /** Cards, order rows, the floating order bar. */
  card: 15,
  /** Buttons, inputs, the green search field. */
  control: 12,
  /** The +ADD button and the qty stepper. */
  icon: 10,
  /** Small icon tiles inside a row. */
  iconSm: 11,
  /** The item-count badge on a category tile (the design's rounded-md). */
  badge: 6,
  /** Category tiles and the assistant orb. */
  tile: 16,
  /** The splash monogram and the assistant card. */
  panel: 18,
  /** Bottom sheets. */
  sheet: 26,
  /** The splash Acme mark. */
  acmeMark: 26,
  /** Chips, pills, badges, radios. */
  pill: 999,
} as const;

/**
 * Bottom clearance for scrollable content.
 *
 * The prototype scattered pb-36 / pb-24 / pb-[74px] across screens because its
 * phone frame was a fixed height. Here it is one computed number: the tab bar,
 * plus the floating order bar when present, plus the device's own inset.
 */
export const TAB_BAR_HEIGHT = 62;
export const ORDER_BAR_CLEARANCE = 52;

export function scrollBottomInset(
  safeBottom: number,
  withOrderBar = false,
): number {
  return (
    TAB_BAR_HEIGHT +
    (withOrderBar ? ORDER_BAR_CLEARANCE : 0) +
    safeBottom +
    space.md
  );
}

/** Minimum tappable size. Kitchens, sometimes with gloves. */
export const MIN_TOUCH = 44;

/** Grows a small control's touch area to MIN_TOUCH without changing layout. */
export function hitSlopFor(size: number) {
  const pad = Math.max(0, Math.round((MIN_TOUCH - size) / 2));
  return { top: pad, bottom: pad, left: pad, right: pad };
}

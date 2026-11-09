import type { OrderRevision, OrderRevisionLine } from "@app/contracts";

/**
 * The words and figures a revision is described with, in one place.
 *
 * Two screens show the same change, the takeover and the order itself, and
 * they must not describe it differently. Keeping the derivations here is what
 * stops one saying "two items short" while the other says something else.
 */

/**
 * The headline.
 *
 * It states the fact rather than the event: a client opening the app needs to
 * know what is missing, not that a record was edited. "Your order changed" is
 * true of everything and useful for nothing.
 *
 * Short is the trade's own word for an order that cannot be filled in full,
 * which is what a delivery note says and therefore what a kitchen reads.
 */
export function shortfallHeadline(revision: OrderRevision): string {
  const count = revision.lines.length;

  return count === 1 ? "One item short" : `${count} items short`;
}

/** What the revision takes off the estimated total. Never negative. */
export function reductionFils(revision: OrderRevision): number {
  return Math.max(0, revision.totalFilsBefore - revision.totalFilsAfter);
}

/**
 * The supplied quantity, as a figure.
 *
 * A withdrawn line reads "None" rather than 0 or a dash. Zero in a column of
 * quantities is a number the eye can slide past, and "None" cannot be
 * misread as a quantity.
 */
export function supplyingLabel(line: OrderRevisionLine): string {
  return line.change === "withdrawn" ? "None" : String(line.quantityAfter);
}

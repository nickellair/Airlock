import { z } from "zod";

/**
 * Money is always an integer number of fils (AED minor units). Never a float.
 *
 * There are exactly two places a decimal AED value is allowed to exist:
 *  - on the way in, where a price is parsed from a spreadsheet or a form
 *  - on the way out, where it is formatted for display
 * Everything in between — storage, arithmetic, transport — is fils.
 */
export const filsSchema = z
  .number()
  .int("Money must be a whole number of fils")
  .nonnegative();

/** VAT is 5% in the UAE. The order total is always "estimated" — Acme invoices. */
export const VAT_RATE = 0.05;

/**
 * The schema is the source and the type is read off it, so the totals a
 * reply is checked against and the totals the code adds up are one shape.
 */
export const orderTotalsSchema = z.object({
  subtotalFils: filsSchema,
  vatFils: filsSchema,
  totalFils: filsSchema,
});
export type OrderTotals = z.infer<typeof orderTotalsSchema>;

/**
 * The one place order money is added up, so the admin panel, the customer app
 * and the API cannot disagree by a few fils.
 *
 * VAT is computed once on the subtotal, never per line: rounding each line
 * separately and summing gives a different answer, and the number shown to the
 * client has to match the one the API computed.
 */
export function orderTotals(
  lines: readonly { quantity: number; unitPriceFils: number }[],
): OrderTotals {
  const subtotalFils = lines.reduce(
    (sum, line) => sum + line.quantity * line.unitPriceFils,
    0,
  );
  const vatFils = Math.round(subtotalFils * VAT_RATE);

  return { subtotalFils, vatFils, totalFils: subtotalFils + vatFils };
}

/** Decimal AED (a spreadsheet cell, a form field) to fils. Rounds once. */
export function aedToFils(aed: number): number {
  return Math.round(aed * 100);
}

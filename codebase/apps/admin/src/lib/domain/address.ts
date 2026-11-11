/**
 * How an address names itself on screen.
 *
 * Three cases, and they are three because of what Acme's data actually holds
 * rather than because anyone wanted three:
 *
 *   1. A label and no code, which is 3,419 of 3,437 seeded addresses. The
 *      label is the only name it has, so that is all there is to show.
 *   2. A label and a different code. Both are worth showing, the label first
 *      because it is the one a person recognises.
 *   3. A label that IS the code, which is the 18 that have one today. Acme's
 *      ship-to export fills in a Code column for a minority of rows, and the
 *      fixture builder has always preferred it over the Name column when
 *      choosing a label. Printing the same string twice helps nobody, so it
 *      is shown once and marked as a code, which is the part a reader could
 *      not otherwise tell.
 *
 * Keeping the decision here rather than in three components is what stops the
 * orders table, the order panel and the address cards drifting apart.
 */
export interface AddressNaming {
  /** The line that names the address. */
  heading: string;
  /** True when the heading is itself the code, so it can be marked as one. */
  headingIsCode: boolean;
  /** A code worth showing separately, because the heading is not it. */
  code?: string;
}

export function nameAddress(address: {
  label: string;
  code?: string;
}): AddressNaming {
  const code = address.code?.trim();

  if (!code) return { heading: address.label, headingIsCode: false };
  if (code === address.label) return { heading: code, headingIsCode: true };

  return { heading: address.label, headingIsCode: false, code };
}

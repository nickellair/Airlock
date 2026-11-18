/**
 * How an address names itself on screen.
 *
 * Three cases, and they are three because of what Acme's data actually holds
 * rather than because anyone wanted three:
 *
 *   1. A label and no code, which is 40 of 3,437 seeded addresses: the
 *      pilot clients' own, and the one made up for a client with no ship-to
 *      row. The label is the only name it has, so that is all there is to
 *      show. An address staff add by hand lands here too.
 *   2. A label and a different code. No seeded address is like this, but an
 *      Administrator can make one. Both are worth showing, the label first
 *      because it is the one a person recognises.
 *   3. A label that IS the code, which is the other 3,397. Every row of Acme's
 *      ship-to export has a Code, and the fixture builder prefers it over the
 *      Name column when choosing a label, because the Name is the client's
 *      own name four times in five and repeats within a client. Printing the
 *      same string twice helps nobody, so it is shown once and marked as a
 *      code, which is the part a reader could not otherwise tell.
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
  /**
   * What a copy control puts on the clipboard: the code when there is one,
   * because that is what gets pasted into Acme's ERP, and the label otherwise.
   */
  copyText: string;
  /** Which of the two `copyText` is, so the control can name it. */
  copies: "code" | "label";
}

export function nameAddress(address: {
  label: string;
  code?: string;
}): AddressNaming {
  const code = address.code?.trim();

  if (!code) {
    return {
      heading: address.label,
      headingIsCode: false,
      copyText: address.label,
      copies: "label",
    };
  }
  if (code === address.label) {
    return { heading: code, headingIsCode: true, copyText: code, copies: "code" };
  }

  return {
    heading: address.label,
    headingIsCode: false,
    code,
    copyText: code,
    copies: "code",
  };
}

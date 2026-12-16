import type { ColumnAliases } from "../workbook.js";
import { cleanText } from "../normalise.js";

/**
 * The price-sheet format Acme keeps its client price lists in.
 *
 * Not a sixth importer: it is the approved-products import wearing different
 * clothes. One tab per client, the tab name is the client's name, and the
 * columns are Acme's own spellings. Once a tab is matched to a client, each row
 * is a client code plus a product code plus a price — which is exactly what
 * the approved-products importer already parses, diffs and applies. Reusing
 * it is not a shortcut; it is the only way the two paths cannot disagree
 * about what a price change means.
 *
 * The sample file (scripts/data/CUSTOMER SAMPLE.xlsx, synthetic) carries every
 * awkwardness this has to survive: the code column is headed "ACME PRODUCT
 * CODE" on one tab and "CODE" on the next, "PRICE AS PER UOM " carries a
 * trailing space, and there is a "HARBOUR LANE CAFE" tab for a client that
 * does not exist.
 */
export const PRICE_SHEET_COLUMNS: ColumnAliases = {
  productCode: ["CODE", "ACME PRODUCT CODE", "PRODUCT CODE"],
  name: ["PRODUCT", "PRODUCT NAME", "DESCRIPTION"],
  packing: ["UOM", "PACKING"],
  clientPrice: ["PRICE", "PRICE AS PER UOM", "CLIENT PRICE"],
  unit: ["REMARKS", "UNIT"],
};

export const PRICE_SHEET_REQUIRED = ["productCode", "clientPrice"] as const;

/**
 * The key a client name is matched on, from either side.
 *
 * "COPPER POT KITCHEN" on a tab and "Copper Pot Kitchen" in the database are the
 * same client; so are "SALTWATER FISH BAR" and "Saltwater Fish Bar".
 */
export function clientNameKey(value: string): string {
  return cleanText(value).toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** The client a tab name points at, or null if nothing matches it. */
export function matchClientByTab(
  tabName: string,
  clients: { code: string; name: string }[],
): string | null {
  const key = clientNameKey(tabName);
  if (!key) return null;

  const exact = clients.find((client) => clientNameKey(client.name) === key);
  return exact?.code ?? null;
}

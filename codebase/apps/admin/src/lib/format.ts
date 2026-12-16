/**
 * Display formatting. This is one of exactly two places a decimal AED value is
 * allowed to exist — the other is parsing on the way in. Everything else in
 * the app works in integer fils. See @app/contracts/money.
 */

const AED = new Intl.NumberFormat("en-AE", {
  style: "currency",
  currency: "AED",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 17200 -> "AED 172.00". Replaces the prototype's `money()` and its toFixed. */
export function formatAed(fils: number): string {
  return AED.format(fils / 100);
}

/**
 * Parse a price a human typed. Tolerates "AED 172", "172.00" and stray spaces,
 * because Acme's spreadsheets contain all three. Returns fils, or null if the
 * text isn't a usable price.
 */
export function parseAedToFils(input: string): number | null {
  const cleaned = input.replace(/aed/gi, "").replace(/,/g, "").trim();
  if (cleaned === "") return null;

  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) return null;
  // More than two decimals is a typo, not a price.
  if (Math.abs(value * 100 - Math.round(value * 100)) > 1e-9) return null;

  return Math.round(value * 100);
}

const DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const DATE_TIME = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** ISO -> "16 Jun 2026", the wording the look-and-feel rules ask for. */
export function formatDate(iso: string): string {
  return DATE.format(new Date(iso));
}

/** ISO -> "16 Jun, 10:42", used in order history. */
export function formatDateTime(iso: string): string {
  return DATE_TIME.format(new Date(iso)).replace(/(\w) (\d{2}:)/, "$1, $2");
}

/** "Copper Pot Kitchen" -> "C". Used for the client and staff avatars. */
export function initial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "?";
}

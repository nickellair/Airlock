/**
 * Display formatting.
 *
 * This is one of exactly two places a decimal AED value may exist (the other
 * is parsing on the way in). Everything else works in integer fils — see
 * @app/contracts/money.
 *
 * WHY NOT Intl. apps/admin's formatAed uses Intl.NumberFormat with
 * `style: "currency"`, which is correct there because it runs on Node/V8. On
 * Hermes, Intl is a partial and platform-divergent implementation: `en-AE`
 * currency can come back with the Arabic dirham symbol, a non-breaking space,
 * or the symbol trailing. Admin's own test hedges with
 * `expect(...).toContain("172.00")` rather than pinning the string, which tells
 * you the output was never stable.
 *
 * wiki/product/03-customer-app.md pins it exactly: "Numbers are always
 * formatted: 'AED 1,843.80', never '1843.8'." So the grouping is hand-rolled.
 * Six lines, zero platform risk, one guaranteed string.
 *
 * apps/admin's formatter and this one must agree. format.test.ts is the
 * contract between them.
 */

/** 184380 -> "AED 1,843.80". Always two decimals, always grouped. */
export function formatAed(fils: number): string {
  return `AED ${formatAedAmount(fils)}`;
}

/** The bare number, for places that render "AED" as its own element. */
export function formatAedAmount(fils: number): string {
  const rounded = Math.round(fils);
  const sign = rounded < 0 ? "-" : "";
  const absolute = Math.abs(rounded);

  const whole = Math.floor(absolute / 100);
  const cents = absolute % 100;

  return `${sign}${group(whole)}.${String(cents).padStart(2, "0")}`;
}

/** 1843 -> "1,843". Thousands separators, which toFixed does not give. */
function group(value: number): string {
  const digits = String(value);
  let out = "";

  for (let i = 0; i < digits.length; i += 1) {
    // A separator every three digits, counted from the right.
    if (i > 0 && (digits.length - i) % 3 === 0) out += ",";
    out += digits[i];
  }

  return out;
}

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/**
 * ISO -> "16 Jun 2026", the wording the look-and-feel rules ask for.
 * A 12-element array rather than Intl.DateTimeFormat, for the same reason as
 * the money above.
 */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** ISO -> "16 Jun, 09:14". Used on the order timeline. */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${hh}:${mm}`;
}

/** "Copper Pot Kitchen" -> "B". The client avatar. */
export function initial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "?";
}

/** 1 -> "1 item", 12 -> "12 items". The spec's wording, everywhere. */
export function itemCount(n: number): string {
  return `${n} ${n === 1 ? "item" : "items"}`;
}

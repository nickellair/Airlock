/**
 * "Today" means today in Dubai, not today on whatever host happens to be
 * running the server.
 *
 * This matters: Acme Foods operates in the UAE, and the proposal puts
 * hosting on Azure. A server in another region computing day boundaries from
 * its own clock would show staff the wrong "orders today" — orders placed
 * during the Dubai morning could land in yesterday's or tomorrow's count.
 *
 * Rather than doing UTC-offset arithmetic, these helpers reduce an instant to
 * its calendar date *in Dubai* and compare those. That sidesteps offsets
 * entirely and stays correct if the business ever moves or a zone gains DST.
 */
export const ACME_TIME_ZONE = "Asia/Dubai";

// en-CA formats as YYYY-MM-DD, which sorts and compares as a plain string.
const DATE_IN_DUBAI = new Intl.DateTimeFormat("en-CA", {
  timeZone: ACME_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The Dubai calendar date of an instant, e.g. "2026-10-14". */
export function businessDate(at: Date | string): string {
  return DATE_IN_DUBAI.format(typeof at === "string" ? new Date(at) : at);
}

/**
 * The Dubai calendar dates covering the last `days` days, including today.
 * Used for "this week", which the spec defines as a rolling seven days.
 */
export function recentBusinessDates(now: Date, days: number): Set<string> {
  const dates = new Set<string>();
  for (let offset = 0; offset < days; offset += 1) {
    dates.add(businessDate(new Date(now.getTime() - offset * 86_400_000)));
  }
  return dates;
}

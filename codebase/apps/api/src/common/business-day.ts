/**
 * "Today" means today in Dubai, not today on whatever host is running this.
 *
 * Acme Foods (the fictional food pack's organisation) operates in the UAE,
 * and the server may run anywhere. A server in another time zone computing day
 * boundaries from its own clock would show staff the wrong "orders today":
 * orders placed during the Dubai morning would land in yesterday's or
 * tomorrow's count. This was a real bug once.
 *
 * Moved here from the admin app, which computed it in JavaScript over every
 * order. The database cannot be asked for a Dubai calendar date without raw
 * SQL, so instead these turn a window of Dubai days into a plain instant range
 * that an indexed `placedAt` comparison can answer.
 */
export const ACME_TIME_ZONE = "Asia/Dubai";

export const DAY_MS = 86_400_000;

// en-CA formats as YYYY-MM-DD, which sorts and compares as a plain string.
const DATE_IN_DUBAI = new Intl.DateTimeFormat("en-CA", {
  timeZone: ACME_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const WALL_CLOCK_IN_DUBAI = new Intl.DateTimeFormat("en-CA", {
  timeZone: ACME_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** The Dubai calendar date of an instant, e.g. "2026-10-15". */
export function businessDate(at: Date | string): string {
  return DATE_IN_DUBAI.format(typeof at === "string" ? new Date(at) : at);
}

/**
 * How far Dubai is ahead of UTC at a given instant, in milliseconds.
 *
 * Read from Intl rather than hardcoded as +4, so this stays correct if the
 * business ever moves or the zone gains DST. It is measured at `instant`
 * rather than at midnight, which would matter on a DST boundary; Dubai has no
 * DST, so the two are always the same here.
 */
function zoneOffsetMs(instant: Date): number {
  const parts = Object.fromEntries(
    WALL_CLOCK_IN_DUBAI.formatToParts(instant).map((part) => [
      part.type,
      part.value,
    ]),
  );

  const wallClock = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );

  return wallClock - instant.getTime();
}

/** The instant at which the Dubai day containing `instant` began. */
export function startOfBusinessDay(instant: Date): Date {
  const [year, month, day] = businessDate(instant).split("-").map(Number);
  const midnight = Date.UTC(year!, month! - 1, day!);

  return new Date(midnight - zoneOffsetMs(instant));
}

/**
 * A half-open instant range `[from, to)` covering the last `days` Dubai days,
 * today included. `days: 1` is today; `days: 7` is the rolling week the spec
 * asks for.
 */
export function businessDayRange(
  now: Date,
  days: number,
): { from: Date; to: Date } {
  const start = startOfBusinessDay(now);

  return {
    from: new Date(start.getTime() - (days - 1) * DAY_MS),
    to: new Date(start.getTime() + DAY_MS),
  };
}

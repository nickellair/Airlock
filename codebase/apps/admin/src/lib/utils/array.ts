/**
 * Helpers for `noUncheckedIndexedAccess`, which is on for this repo.
 *
 * It makes every `rows[0]` and `map.get(id)` a `T | undefined`. Reaching for
 * `!` at each site hides real bugs, so narrow once, here, instead.
 */

/** First element, or undefined. Honest about an empty array. */
export function first<T>(items: readonly T[]): T | undefined {
  return items.length > 0 ? items[0] : undefined;
}

/**
 * Look up a value that the caller believes must exist, and throw a message
 * worth reading if it does not. Use for fixture and relation lookups where a
 * miss means the data is broken, not that the user did something.
 */
export function requireValue<T>(
  value: T | undefined | null,
  what: string,
): T {
  if (value === undefined || value === null) {
    throw new Error(`Expected ${what} to exist`);
  }
  return value;
}

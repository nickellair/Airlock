import "server-only";
import { ApiError } from "./client";

/**
 * Turning an API failure back into the result shape the Server Actions read.
 *
 * The actions above these modules were written against a mock that returned
 * `{ ok: false, reason }` and they have not changed, so this is where an HTTP
 * status becomes a reason again. Keeping the seam here rather than widening it
 * into every action is the whole point of the data folder.
 *
 * Anything not named in `reasons` is rethrown. A 500 is not a form error and
 * must not be rendered as one — it should reach the error boundary.
 */
export async function asResult<Reason extends string>(
  work: Promise<{ id?: string }>,
  reasons: Partial<Record<number, Reason>>,
  fallbackId = "",
): Promise<{ ok: true; id: string } | { ok: false; reason: Reason }> {
  try {
    const result = await work;
    return { ok: true, id: result?.id ?? fallbackId };
  } catch (error) {
    if (error instanceof ApiError) {
      const reason = reasons[error.status];
      if (reason) return { ok: false, reason };
    }
    throw error;
  }
}

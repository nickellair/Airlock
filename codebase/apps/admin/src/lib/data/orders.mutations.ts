import type { ReviseOrderInput } from "@app/contracts";
import { ApiError, api } from "@/lib/api/client";

/**
 * Order writes.
 *
 * The status is not sent. The API derives the next step from the current one,
 * so a stale page cannot skip Acknowledged and jump an order to Delivered —
 * and a second click on the same button loses the race rather than writing a
 * second history entry.
 */
export type AdvanceResult =
  | { ok: true }
  | {
      ok: false;
      reason: "not-found" | "already-final" | "so-number-required";
      /**
       * The API's own wording, passed through rather than replaced.
       *
       * A revision is refused for reasons only the server knows, and they are
       * specific and actionable: which item cannot go up, that an order cannot
       * be emptied. Collapsing those into "could not be updated" would leave
       * staff with no idea what to change.
       */
      message?: string;
    };

export async function advanceOrder(
  reference: string,
  input: { soNumber?: string; revision?: ReviseOrderInput },
): Promise<AdvanceResult> {
  try {
    await api.post(`/orders/${encodeURIComponent(reference)}/advance`, {
      ...(input.soNumber ? { soNumber: input.soNumber } : {}),
      ...(input.revision ? { revision: input.revision } : {}),
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 404) return { ok: false, reason: "not-found" };
      if (error.status === 409) {
        return { ok: false, reason: "already-final", message: error.message };
      }
      if (error.status === 400) {
        return {
          ok: false,
          reason: "so-number-required",
          message: error.message,
        };
      }
    }
    throw error;
  }
}

/** Correct an SO number after the fact; the spec allows this at any time. */
export async function setOrderSoNumber(
  reference: string,
  soNumber: string,
): Promise<AdvanceResult> {
  try {
    await api.post(`/orders/${encodeURIComponent(reference)}/so-number`, {
      soNumber,
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 404) return { ok: false, reason: "not-found" };
      if (error.status === 400) return { ok: false, reason: "so-number-required" };
    }
    throw error;
  }
}

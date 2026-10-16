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
  | { ok: false; reason: "not-found" | "already-final" | "so-number-required" };

export async function advanceOrder(
  reference: string,
  input: { soNumber?: string },
): Promise<AdvanceResult> {
  try {
    await api.post(`/orders/${encodeURIComponent(reference)}/advance`, {
      ...(input.soNumber ? { soNumber: input.soNumber } : {}),
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 404) return { ok: false, reason: "not-found" };
      if (error.status === 409) return { ok: false, reason: "already-final" };
      if (error.status === 400) return { ok: false, reason: "so-number-required" };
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

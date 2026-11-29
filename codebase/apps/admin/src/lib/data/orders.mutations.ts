import type {
  ReferenceNumbers,
  ReviseOrderInput,
  SetReferenceNumbersInput,
} from "@app/contracts";
import { ApiError, api } from "@/lib/api/client";

/**
 * Order writes.
 *
 * The status is not sent. The API derives the next step from the current one,
 * so a stale page cannot skip Acknowledged and jump an order to Delivered,
 * and a second click on the same button loses the race rather than writing a
 * second history entry.
 */
export type AdvanceResult =
  | { ok: true }
  | {
      ok: false;
      reason: "not-found" | "conflict" | "reference-number-required";
      /**
       * The API's own wording, passed through rather than replaced.
       *
       * A revision is refused for reasons only the server knows, and they are
       * specific and actionable: which item cannot go up, that an order cannot
       * be emptied, that a number is already on another order. Collapsing
       * those into "could not be updated" would leave staff with no idea what
       * to change.
       */
      message?: string;
    };

function refused(error: unknown): AdvanceResult {
  if (error instanceof ApiError) {
    if (error.status === 404) return { ok: false, reason: "not-found" };
    if (error.status === 409) {
      return { ok: false, reason: "conflict", message: error.message };
    }
    if (error.status === 400) {
      return {
        ok: false,
        reason: "reference-number-required",
        message: error.message,
      };
    }
  }
  throw error;
}

/** Only the numbers actually given, so an absent one is absent from the body. */
function given(numbers: ReferenceNumbers): ReferenceNumbers {
  return Object.fromEntries(
    Object.entries(numbers).filter(([, value]) => Boolean(value)),
  );
}

export async function advanceOrder(
  reference: string,
  input: ReferenceNumbers & { revision?: ReviseOrderInput },
): Promise<AdvanceResult> {
  const { revision, ...numbers } = input;

  try {
    await api.post(`/orders/${encodeURIComponent(reference)}/advance`, {
      ...given(numbers),
      ...(revision ? { revision } : {}),
    });
    return { ok: true };
  } catch (error) {
    return refused(error);
  }
}

/**
 * Correct one or more reference numbers after the fact. Acme allows this at any
 * status (decision log, 27 Nov 2026 D3); it never moves the order.
 */
export async function setOrderReferenceNumbers(
  reference: string,
  input: SetReferenceNumbersInput,
): Promise<AdvanceResult> {
  try {
    await api.post(
      `/orders/${encodeURIComponent(reference)}/reference-numbers`,
      given(input),
    );
    return { ok: true };
  } catch (error) {
    return refused(error);
  }
}

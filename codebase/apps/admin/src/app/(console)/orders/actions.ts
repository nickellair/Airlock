"use server";

import { revalidatePath } from "next/cache";
import {
  orderReferenceSchema,
  reviseOrderSchema,
  soNumberSchema,
  type ReviseOrderInput,
} from "@app/contracts";
import { requireSession } from "@/lib/auth/session";
import { advanceOrder } from "@/lib/data/orders.mutations";
import { getOrder } from "@/lib/data/orders";
import { nextStep } from "@/lib/domain/order-status";
import { actionError, actionSuccess, type ActionState } from "@/lib/forms";

/**
 * Advance an order one step along the status flow.
 *
 * The next status is not accepted from the form — the server reads the order
 * and recomputes it. The form only supplies what the step asks for, which
 * today is an SO number when acknowledging and nothing otherwise (decision D6
 * removed picklist and invoice numbers).
 *
 * Acknowledging may also carry a revision: the reduced quantities Acme can
 * actually supply. It rides on this action rather than having one of its own
 * so that the change and the acknowledgement are one transaction, and the
 * client never sees a pending order whose contents have already moved.
 */
export async function advanceOrderStatusAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();

  if (!session.permissions.includes("updateOrderStatus")) {
    return actionError("You do not have permission to update order status.");
  }

  const reference = orderReferenceSchema.safeParse(formData.get("reference"));
  if (!reference.success) {
    return actionError("That order reference is not valid.");
  }

  const order = await getOrder(reference.data);
  if (!order) {
    return actionError("That order no longer exists.");
  }

  const step = nextStep(order.status);
  if (!step) {
    return actionError("This order is already delivered.");
  }

  let soNumber: string | undefined;

  if (step.asks.includes("soNumber")) {
    const parsed = soNumberSchema.safeParse(
      String(formData.get("soNumber") ?? "").trim(),
    );

    if (!parsed.success) {
      return actionError("Enter the SO number to acknowledge this order.", {
        soNumber: [parsed.error.issues.at(0)?.message ?? "Required"],
      });
    }
    soNumber = parsed.data;
  }

  let revision: ReviseOrderInput | undefined;
  const staged = formData.get("revision");

  if (typeof staged === "string" && staged !== "") {
    /**
     * One serialised field rather than one per line, so the shape is parsed
     * here in one go. Anything malformed is a bug in the form rather than
     * something staff can correct, so it says so plainly instead of guessing
     * which line was meant.
     */
    let candidate: unknown;
    try {
      candidate = JSON.parse(staged);
    } catch {
      return actionError("Those changes could not be read. Reload and try again.");
    }

    const parsed = reviseOrderSchema.safeParse(candidate);

    if (!parsed.success) {
      return actionError("Those changes could not be read. Reload and try again.");
    }

    // The API refuses this too. Checked here as well because the message can
    // be specific about what happened rather than generic about a conflict.
    if (order.status !== "placed") {
      return actionError(
        "This order has already been acknowledged, so its items can no longer be changed.",
      );
    }

    revision = parsed.data;
  }

  // Who did it is no longer passed: the API stamps the event with whoever the
  // request is acting as, which is the only version that cannot be forged.
  const result = await advanceOrder(reference.data, { soNumber, revision });

  if (!result.ok) {
    // The API's wording when it has one: a refused revision names the item or
    // the rule, and that is what staff need in order to fix it.
    return actionError(
      result.message ?? "That order could not be updated. Reload and try again.",
    );
  }

  // The order book, and the dashboard counts and sidebar badge that depend on
  // it, all need to reflect the new status.
  revalidatePath("/orders");
  revalidatePath("/", "layout");

  return actionSuccess("Saved");
}

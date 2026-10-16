"use server";

import { revalidatePath } from "next/cache";
import { orderReferenceSchema, soNumberSchema } from "@app/contracts";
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

  // Who did it is no longer passed: the API stamps the event with whoever the
  // request is acting as, which is the only version that cannot be forged.
  const result = await advanceOrder(reference.data, { soNumber });

  if (!result.ok) {
    return actionError("That order could not be updated. Reload and try again.");
  }

  // The order book, and the dashboard counts and sidebar badge that depend on
  // it, all need to reflect the new status.
  revalidatePath("/orders");
  revalidatePath("/", "layout");

  return actionSuccess("Saved");
}

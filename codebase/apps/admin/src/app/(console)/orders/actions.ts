"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  REFERENCE_NUMBERS,
  REFERENCE_NUMBER_KEYS,
  orderReferenceSchema,
  reviseOrderSchema,
  statusAfter,
  statusLabel,
  type ReferenceNumberKey,
  type ReferenceNumbers,
  type ReviseOrderInput,
} from "@app/contracts";
import { requireSession } from "@/lib/auth/session";
import { advanceOrder, setOrderReferenceNumbers } from "@/lib/data/orders.mutations";
import { getOrder } from "@/lib/data/orders";
import { nextStep } from "@/lib/domain/order-status";
import { actionError, actionSuccess, type ActionState } from "@/lib/forms";

/**
 * Advance an order one step along the status flow.
 *
 * The next status is not accepted from the form: the server reads the order
 * and recomputes it. The form only supplies the reference numbers the step
 * asks for, which REFERENCE_NUMBERS describes: the SO number to acknowledge,
 * a shipment number to dispatch, an invoice number to deliver (decision log,
 * 27 Nov 2026).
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
  const next = statusAfter(order.status);
  if (!step || !next) {
    return actionError("This order is already delivered.");
  }

  const numbers: ReferenceNumbers = {};

  for (const key of step.asks) {
    const field = REFERENCE_NUMBERS[key];
    const parsed = field.schema.safeParse(String(formData.get(key) ?? "").trim());

    if (!parsed.success) {
      return actionError(
        `Enter the ${field.label} before this order can be ${statusLabel(next).toLowerCase()}.`,
        { [key]: [parsed.error.issues.at(0)?.message ?? "Required"] },
      );
    }
    numbers[key] = parsed.data;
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
  const result = await advanceOrder(reference.data, { ...numbers, revision });

  if (!result.ok) {
    // The API's wording when it has one: a refused revision names the item or
    // the rule, a duplicate number names which, and that is what staff need in
    // order to fix it.
    return actionError(
      result.message ?? "That order could not be updated. Reload and try again.",
    );
  }

  // The order book, and the dashboard counts and sidebar badge that depend on
  // it, all need to reflect the new status.
  revalidatePath("/orders");
  revalidatePath("/", "layout");

  // The next-step dialog asks to be closed on success by naming where to go.
  // Only a path inside the order book is honoured, so a form cannot send a
  // browser anywhere else.
  const returnTo = formData.get("returnTo");
  if (typeof returnTo === "string" && /^\/orders(\?|$)/.test(returnTo)) {
    redirect(returnTo);
  }

  return actionSuccess("Saved");
}

function isReferenceNumberKey(value: unknown): value is ReferenceNumberKey {
  return (REFERENCE_NUMBER_KEYS as readonly unknown[]).includes(value);
}

/**
 * Correct one reference number from the order panel, at any status.
 *
 * One field at a time, because that is how the panel offers it: each number
 * has its own row with its own Edit. The same permission as advancing, and
 * the API checks it again.
 */
export async function setReferenceNumberAction(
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

  const key = formData.get("field");
  if (!isReferenceNumberKey(key)) {
    return actionError("That is not a reference number this order carries.");
  }

  const field = REFERENCE_NUMBERS[key];
  const parsed = field.schema.safeParse(String(formData.get("value") ?? "").trim());

  if (!parsed.success) {
    return actionError(`Check the ${field.label}.`, {
      [key]: [parsed.error.issues.at(0)?.message ?? "Required"],
    });
  }

  const result = await setOrderReferenceNumbers(reference.data, {
    [key]: parsed.data,
  });

  if (!result.ok) {
    return actionError(
      result.message ?? "That number could not be saved. Reload and try again.",
    );
  }

  revalidatePath("/orders");

  return actionSuccess("Saved");
}

"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { OrderStatus } from "@app/contracts";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { FormStatus } from "@/components/ui/form-status";
import { IDLE } from "@/lib/forms";
import { nextStep } from "@/lib/domain/order-status";
import { advanceOrderStatusAction } from "../actions";

/**
 * The one action available on an order, derived from its status.
 *
 * The prototype let staff set any status at any time and told the user so
 * ("Freely editable anytime — no transition rules"). Here the flow decides:
 * Placed offers "Acknowledge order" and asks for the SO number, Acknowledged
 * offers "Mark as dispatched", Dispatched offers "Mark as delivered", and
 * Delivered offers nothing.
 *
 * Nothing asks for a picklist or invoice number — decision D6 removed both.
 */
function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="gold" disabled={pending} className="w-full">
      {pending ? "Saving…" : label}
    </Button>
  );
}

export function NextStepForm({
  reference,
  status,
  canUpdate,
}: {
  reference: string;
  status: OrderStatus;
  canUpdate: boolean;
}) {
  const [state, formAction] = useActionState(advanceOrderStatusAction, IDLE);
  const step = nextStep(status);

  if (!step) {
    return (
      <p className="text-sm text-muted">
        This order is delivered. There is nothing left to do.
      </p>
    );
  }

  if (!canUpdate) {
    return (
      <p className="text-sm text-muted">
        You do not have permission to update order status.
      </p>
    );
  }

  const fieldErrors = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="reference" value={reference} />

      {step.asks.includes("soNumber") && (
        <TextField
          label="SO number"
          name="soNumber"
          placeholder="SO-55021"
          hint="Acme's sales order number for this order."
          error={fieldErrors?.soNumber?.at(0)}
          required
        />
      )}

      <SubmitButton label={step.label} />
      <FormStatus state={state} />
    </form>
  );
}

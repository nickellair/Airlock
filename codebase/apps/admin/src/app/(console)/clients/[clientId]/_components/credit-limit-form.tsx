"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { FormStatus } from "@/components/ui/form-status";
import { IDLE } from "@/lib/forms";
import { setCreditLimitAction } from "../actions";

function Buttons({ hasLimit }: { hasLimit: boolean }) {
  const { pending } = useFormStatus();

  return (
    <>
      <Button type="submit" variant="primary" disabled={pending}>
        {pending ? "Saving…" : "Save limit"}
      </Button>
      {hasLimit && (
        <Button
          type="submit"
          variant="ghost"
          name="intent"
          value="clear"
          disabled={pending}
        >
          Clear limit
        </Button>
      )}
    </>
  );
}

/**
 * The credit limit, for an Administrator (decision log, 27 Nov 2026 D7).
 *
 * Its own form rather than a field on the details form above, because it has
 * its own gate: Sales may save the details and may not touch this. One box in
 * AED, and a separate Clear so an emptied box cannot silently remove a limit.
 *
 * The hint says what the number does and does not do. Staff will otherwise
 * assume the app holds orders over the limit, and it holds nothing: it has no
 * balance to compare against, and Acme applies the limit itself.
 */
export function CreditLimitForm({
  clientId,
  defaultAed,
}: {
  clientId: string;
  /** The current limit as a plain AED amount, e.g. "25000.00", or "" if none. */
  defaultAed: string;
}) {
  const [state, formAction] = useActionState(setCreditLimitAction, IDLE);
  const errors = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="clientId" value={clientId} />

      <TextField
        label="Credit limit (AED)"
        name="creditLimit"
        defaultValue={defaultAed}
        placeholder="25000"
        inputMode="decimal"
        autoComplete="off"
        hint="Shown on the client's Account tab. Orders are not held by the app; Acme applies the limit itself."
        error={errors?.creditLimit?.at(0)}
        className="max-w-xs"
      />

      <div className="flex items-center gap-3">
        <Buttons hasLimit={defaultAed !== ""} />
        <FormStatus state={state} />
      </div>
    </form>
  );
}

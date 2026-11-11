"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { PlusIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { FormStatus } from "@/components/ui/form-status";
import { IDLE } from "@/lib/forms";
import { addAddressAction } from "../actions";

/**
 * Add a branch.
 *
 * Every field is labelled. The prototype's version used placeholders as
 * labels, which screen readers do not announce and which disappear the moment
 * someone starts typing.
 */
function AddButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="sm" disabled={pending}>
      <PlusIcon size={14} />
      {pending ? "Adding…" : "Add address"}
    </Button>
  );
}

export function AddAddressForm({ clientId }: { clientId: string }) {
  const [state, formAction] = useActionState(addAddressAction, IDLE);
  const errors = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <form
      action={formAction}
      className="rounded-card border border-border bg-sunken p-4"
    >
      <input type="hidden" name="clientId" value={clientId} />

      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label="Label"
          name="label"
          placeholder="Karama"
          error={errors?.label?.at(0)}
          required
        />
        <TextField
          label="Ship-to code"
          name="code"
          placeholder="Optional"
          hint="Acme's own code for this address, if it has one."
        />
      </div>
      <TextField
        label="Area"
        name="area"
        className="mt-3"
        placeholder="Karama, Dubai"
      />
      <TextField
        label="Address line"
        name="line"
        className="mt-3"
        error={errors?.line?.at(0)}
        required
      />
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <TextField label="Site contact" name="siteContact" />
        <TextField label="Phone" name="phone" />
      </div>

      <div className="mt-4 flex items-center gap-3">
        <AddButton />
        <FormStatus state={state} />
      </div>
    </form>
  );
}

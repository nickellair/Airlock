"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { FormStatus } from "@/components/ui/form-status";
import { IDLE } from "@/lib/forms";
import { saveClientAction } from "../actions";

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" disabled={pending}>
      {pending ? "Saving…" : "Save changes"}
    </Button>
  );
}

export function ClientDetailsForm({
  clientId,
  defaults,
  accountManagers,
}: {
  clientId: string;
  defaults: {
    code: string;
    name: string;
    contactName: string;
    email: string;
    phone: string;
    paymentTerms: string;
    accountManagerId: string;
  };
  accountManagers: readonly { id: string; name: string }[];
}) {
  const [state, formAction] = useActionState(saveClientAction, IDLE);
  const errors = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <form action={formAction} className="max-w-2xl space-y-4">
      <input type="hidden" name="clientId" value={clientId} />

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Company name"
          name="name"
          defaultValue={defaults.name}
          error={errors?.name?.at(0)}
          required
        />
        <TextField
          label="Client code"
          name="code"
          defaultValue={defaults.code}
          hint="Imports match on this."
          error={errors?.code?.at(0)}
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Contact name"
          name="contactName"
          defaultValue={defaults.contactName}
        />
        <TextField
          label="Phone"
          name="phone"
          defaultValue={defaults.phone}
        />
      </div>

      <TextField
        label="Email"
        name="email"
        type="email"
        defaultValue={defaults.email}
        hint="Welcome email and every sign-in code go here."
        error={errors?.email?.at(0)}
        required
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Payment terms"
          name="paymentTerms"
          defaultValue={defaults.paymentTerms}
        />
        <SelectField
          label="Account manager"
          name="accountManagerId"
          defaultValue={defaults.accountManagerId}
        >
          <option value="">Not assigned</option>
          {accountManagers.map((manager) => (
            <option key={manager.id} value={manager.id}>
              {manager.name}
            </option>
          ))}
        </SelectField>
      </div>

      <div className="flex items-center gap-3 pt-1">
        <SaveButton />
        <FormStatus state={state} />
      </div>
    </form>
  );
}

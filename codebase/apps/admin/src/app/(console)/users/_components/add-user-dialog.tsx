"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { roleSchema } from "@app/contracts";
import { Button, ButtonLink } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { FormStatus } from "@/components/ui/form-status";
import { Dialog } from "@/components/ui/overlay";
import { IDLE } from "@/lib/forms";
import { addStaffAction } from "../actions";

/**
 * Invite a staff member. Name, email and role only — the spec is explicit
 * that an invitation email goes out and no password is ever set here.
 */
function InviteButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="gold" size="sm" disabled={pending}>
      {pending ? "Sending…" : "Send invitation"}
    </Button>
  );
}

export function AddUserDialog() {
  const [state, formAction] = useActionState(addStaffAction, IDLE);
  const errors = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <Dialog title="Add user" returnHref="/users">
      <form action={formAction} className="space-y-4" id="add-user">
        <TextField
          label="Name"
          name="name"
          error={errors?.name?.at(0)}
          required
        />
        <TextField
          label="Work email"
          name="email"
          type="email"
          placeholder="name@acmefoods.example"
          hint="The invitation and every sign-in code go here."
          error={errors?.email?.at(0)}
          required
        />
        <SelectField
          label="Role"
          name="role"
          defaultValue="Sales"
          error={errors?.role?.at(0)}
        >
          {roleSchema.options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </SelectField>

        <div className="flex items-center justify-end gap-2 pt-1">
          <FormStatus state={state} />
          <ButtonLink href="/users" variant="secondary" size="sm">
            Cancel
          </ButtonLink>
          <InviteButton />
        </div>
      </form>
    </Dialog>
  );
}

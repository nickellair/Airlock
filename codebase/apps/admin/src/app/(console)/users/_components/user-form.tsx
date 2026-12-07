"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  PERMISSION_LABELS,
  PERMISSIONS,
  ROLE_DESCRIPTIONS,
  roleSchema,
  type Permission,
  type Role,
} from "@app/contracts";
import { Button } from "@/components/ui/button";
import { ChoiceCards } from "@/components/ui/choice-cards";
import { Eyebrow } from "@/components/ui/eyebrow";
import { Switch, TextField } from "@/components/ui/field";
import { FormStatus } from "@/components/ui/form-status";
import { IDLE } from "@/lib/forms";
import { saveStaffAction } from "../actions";
import { DivisionAccessFields } from "./division-access-fields";

/**
 * Details, role, the six permission switches and division access, saved
 * together.
 *
 * The switches are real checkboxes sharing one name, so the action reads them
 * with `formData.getAll("permissions")` — no client state to keep in step.
 */
function SaveButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="primary" disabled={pending}>
      {pending ? "Saving…" : "Save changes"}
    </Button>
  );
}

export function UserForm({
  staffId,
  name,
  email,
  role,
  permissions,
  access,
  divisions,
}: {
  staffId: string;
  name: string;
  email: string;
  role: Role;
  permissions: Permission[];
  /** Their division access: null for every division. */
  access: string[] | null;
  /** Every division in the catalogue. */
  divisions: string[];
}) {
  const [state, formAction] = useActionState(saveStaffAction, IDLE);
  const errors = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="staffId" value={staffId} />

      <TextField
        label="Name"
        name="name"
        defaultValue={name}
        error={errors?.name?.at(0)}
        required
      />
      <TextField
        label="Work email"
        name="email"
        type="email"
        defaultValue={email}
        error={errors?.email?.at(0)}
        required
      />
      <ChoiceCards
        legend="Role"
        name="role"
        defaultValue={role}
        choices={roleSchema.options.map((option) => ({
          value: option,
          label: option,
          description: ROLE_DESCRIPTIONS[option],
        }))}
        error={errors?.role?.at(0)}
        hint="Roles are fixed. Use the switches below for exceptions."
      />

      <fieldset>
        <Eyebrow as="legend">Permissions</Eyebrow>
        <div className="mt-1 divide-y divide-border">
          {PERMISSIONS.map((permission) => (
            <Switch
              key={permission}
              name="permissions"
              value={permission}
              label={PERMISSION_LABELS[permission]}
              defaultChecked={permissions.includes(permission)}
            />
          ))}
        </div>
      </fieldset>

      <DivisionAccessFields
        role={role}
        access={access}
        divisions={divisions}
        error={errors?.divisions?.at(0)}
      />

      <div className="flex items-center gap-3">
        <SaveButton />
        <FormStatus state={state} />
      </div>
    </form>
  );
}

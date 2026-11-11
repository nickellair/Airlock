"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { Address } from "@app/contracts";
import { Button, ButtonLink } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { FormStatus } from "@/components/ui/form-status";
import { IDLE } from "@/lib/forms";
import { updateAddressAction } from "../actions";

/**
 * Correct an address, in place of the card it belongs to.
 *
 * Same five fields as adding one, in the same order, because they are the
 * same five facts: an edit form that reorders or renames them makes staff
 * read it twice.
 *
 * Every field is prefilled and submitted, even the ones left untouched. The
 * API takes a whole address rather than a patch, so a blank field here means
 * "clear it", not "leave it".
 *
 * Editing cannot disturb an order already delivered here. Each order points
 * at the exact version it froze, and saving appends a new version rather than
 * rewriting one.
 */
function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="sm" disabled={pending}>
      {pending ? "Saving…" : "Save changes"}
    </Button>
  );
}

export function EditAddressForm({
  clientId,
  address,
  cancelHref,
}: {
  clientId: string;
  address: Address;
  cancelHref: string;
}) {
  const [state, formAction] = useActionState(updateAddressAction, IDLE);
  const errors = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <form action={formAction}>
      <input type="hidden" name="clientId" value={clientId} />
      <input type="hidden" name="addressId" value={address.id} />

      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label="Label"
          name="label"
          defaultValue={address.label}
          error={errors?.label?.at(0)}
          required
        />
        <TextField
          label="Ship-to code"
          name="code"
          defaultValue={address.code ?? ""}
          placeholder="Optional"
          hint="Acme's own code for this address, if it has one."
        />
      </div>
      <TextField
        label="Area"
        name="area"
        className="mt-3"
        defaultValue={address.area}
      />
      <TextField
        label="Address line"
        name="line"
        className="mt-3"
        defaultValue={address.line}
        error={errors?.line?.at(0)}
        required
      />
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <TextField
          label="Site contact"
          name="siteContact"
          defaultValue={address.siteContact}
        />
        <TextField label="Phone" name="phone" defaultValue={address.phone} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <SaveButton />
        <ButtonLink href={cancelHref} variant="ghost" size="sm">
          Cancel
        </ButtonLink>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

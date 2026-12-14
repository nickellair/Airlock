"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { REFERENCE_NUMBERS, type ReferenceNumberKey } from "@app/contracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { IDLE, type ActionState } from "@/lib/forms";
import { setReferenceNumberAction } from "../actions";

function SaveButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="primary" size="sm" disabled={pending}>
      {pending ? "Saving…" : "Save"}
    </Button>
  );
}

/**
 * One of Acme's reference numbers in the order panel, with its correction.
 *
 * Acme allows a reference number to be corrected at any status (decision log,
 * 27 Nov 2026 D3; the SO number is the only one since 14 Dec 2026). The row reads as a plain label and value until Edit is
 * pressed, then becomes a one-field form in place, so a correction happens
 * where the wrong value is seen rather than on another screen. Each row is
 * its own form on purpose, so a mistyped number never resubmits another.
 *
 * `canEdit` is false for a number the order has not reached yet: that one is
 * typed through the step button above, not corrected here.
 */
export function ReferenceNumberRow({
  reference,
  field,
  value,
  emptyText,
  canEdit,
}: {
  reference: string;
  field: ReferenceNumberKey;
  value?: string;
  /** What an empty row says, chosen by the panel from the order's status. */
  emptyText: string;
  canEdit: boolean;
}) {
  const [state, formAction] = useActionState(setReferenceNumberAction, IDLE);
  /**
   * The action state as it was when Edit was pressed, or null when reading.
   * The editor stays open while that state is current or has become an
   * error, and closes itself the moment a newer state is a success: the
   * server has re-rendered the panel with the new value by then. Derived
   * rather than set from an effect, so a save never causes a second render
   * just to close the form.
   */
  const [opened, setOpened] = useState<ActionState | null>(null);
  const editing =
    opened !== null && !(state !== opened && state.status === "success");
  const meta = REFERENCE_NUMBERS[field];
  const error =
    editing && state !== opened && state.status === "error"
      ? (state.fieldErrors?.[field]?.at(0) ?? state.message)
      : undefined;

  if (editing) {
    return (
      <form action={formAction} className="space-y-1.5">
        <input type="hidden" name="reference" value={reference} />
        <input type="hidden" name="field" value={field} />
        <div className="flex items-center gap-2">
          <label htmlFor={`${field}-value`} className="w-28 shrink-0 text-muted">
            {meta.label}
          </label>
          <Input
            id={`${field}-value`}
            name="value"
            defaultValue={value ?? ""}
            placeholder={meta.placeholder}
            inputMode={meta.numeric ? "numeric" : undefined}
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            className="py-1.5 text-[13px]"
            autoFocus
            required
          />
          <SaveButton />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setOpened(null)}
          >
            Cancel
          </Button>
        </div>
        {error && (
          <p role="alert" className="pl-30 text-xs font-medium text-danger">
            {error}
          </p>
        )}
      </form>
    );
  }

  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-muted">{meta.label}</dt>
      <dd className="flex items-center gap-1.5 text-ink">
        <span className={value ? undefined : "text-muted"}>{value ?? emptyText}</span>
        {canEdit && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-my-1 -mr-2 px-2 text-xs"
            onClick={() => setOpened(state)}
            aria-label={`${value ? "Edit" : "Add"} ${meta.label}`}
          >
            {value ? "Edit" : "Add"}
          </Button>
        )}
      </dd>
    </div>
  );
}

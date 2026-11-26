"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button, ButtonLink } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { FormStatus } from "@/components/ui/form-status";
import { Dialog } from "@/components/ui/overlay";
import { IDLE } from "@/lib/forms";
import { resetStaffPasswordAction } from "../actions";

function ResetButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="danger" size="sm" disabled={pending}>
      {pending ? "Resetting…" : "Reset password"}
    </Button>
  );
}

/**
 * An Administrator resets a colleague's password to one they type twice.
 *
 * Acme asked for this (decision log, 26 Nov 2026). The person is not made to
 * change it at their next sign-in, so the dialog says plainly that they are
 * signed out and emailed, and that telling them the new one is on whoever
 * set it.
 */
export function ResetPasswordDialog({
  staffId,
  name,
}: {
  staffId: string;
  name: string;
}) {
  const [state, formAction] = useActionState(resetStaffPasswordAction, IDLE);
  const errors = state.status === "error" ? state.fieldErrors : undefined;
  const returnHref = `/users?user=${staffId}`;

  return (
    <Dialog
      title="Reset this password?"
      subtitle={`For ${name}`}
      returnHref={returnHref}
    >
      <form action={formAction} className="space-y-4">
        <input type="hidden" name="staffId" value={staffId} />

        <p className="text-sm text-muted">
          {name} is signed out everywhere and we email them about the change.
          You will need to tell them the new password yourself. They can
          change it later in My account.
        </p>

        <TextField
          label="New password"
          type="password"
          name="password"
          autoComplete="new-password"
          hint="At least 10 characters. Length is what helps; a symbol is not required."
          required
          error={errors?.password?.at(0)}
        />
        <TextField
          label="Confirm password"
          type="password"
          name="confirm"
          autoComplete="new-password"
          required
          error={errors?.confirm?.at(0)}
        />

        <div className="flex items-center justify-end gap-2 pt-1">
          <FormStatus state={state} />
          <ButtonLink href={returnHref} variant="secondary" size="sm">
            Cancel
          </ButtonLink>
          <ResetButton />
        </div>
      </form>
    </Dialog>
  );
}

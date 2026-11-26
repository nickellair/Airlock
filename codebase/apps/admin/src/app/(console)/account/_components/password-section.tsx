"use client";

import { useActionState, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/field";
import { FormStatus } from "@/components/ui/form-status";
import { IDLE } from "@/lib/forms";
import { setPasswordAction } from "../actions";

/**
 * The optional password (spec §8): set, change or remove.
 *
 * "Optional" is the important word. A code is the normal way in and the
 * recovery path, so there is no "forgot password" flow here and nothing is
 * lost by removing one, which is why Remove is offered plainly rather than hidden
 * behind a warning. The spec asks for a security email on every change, and
 * the API sends it.
 */
export function PasswordSection({ hasPassword }: { hasPassword: boolean }) {
  const [state, action, pending] = useActionState(setPasswordAction, IDLE);
  const [editing, setEditing] = useState(false);

  const errors = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <Card title="Password" padded>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[13.5px] text-ink">
            {hasPassword ? (
              <>
                A password is <Badge tone="green">Set</Badge>
              </>
            ) : (
              <>
                A password is <Badge tone="neutral">Not set</Badge>
              </>
            )}
          </p>
          <p className="mt-1 text-xs text-muted">
            {hasPassword
              ? "You can sign in with it, or with a code — whichever you prefer."
              : "You sign in with a 6-digit code. Set a password if you would rather use one."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* URL-driven like every other overlay here, so the dialog is
              rendered on the server and the removal is a plain form post. */}
          {hasPassword && (
            <ButtonLink href="/account?confirm=password" variant="ghost" size="sm" scroll={false}>
              Remove
            </ButtonLink>
          )}

          <Button size="sm" onClick={() => setEditing((open) => !open)}>
            {hasPassword ? "Change password" : "Set a password"}
          </Button>
        </div>
      </div>

      {editing && (
        <form action={action} className="mt-4 space-y-3 border-t border-border pt-4">
          {/*
            Only asked for when there is one. The API checks this rather than
            trusting the form, so a page left open at a borrowed desk cannot
            skip it by removing the field.
          */}
          {hasPassword && (
            <TextField
              label="Current password"
              type="password"
              name="current"
              autoComplete="current-password"
              required
              error={errors?.current?.[0]}
            />
          )}

          <TextField
            label="New password"
            type="password"
            name="password"
            autoComplete="new-password"
            // Only a change ends the other sessions. Setting a first password
            // leaks nothing, so the API leaves them alone, and so does this.
            hint={`At least 10 characters. Length is what helps; a symbol is not required.${
              hasPassword ? " Saving signs you out everywhere else." : ""
            }`}
            required
            error={errors?.password?.[0]}
          />
          <TextField
            label="New password again"
            type="password"
            name="confirm"
            autoComplete="new-password"
            required
            error={errors?.confirm?.[0]}
          />

          <div className="flex items-center gap-2">
            <Button type="submit" variant="primary" size="sm" disabled={pending}>
              {pending ? "Saving…" : "Save password"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setEditing(false)}
            >
              Cancel
            </Button>
            <FormStatus state={state} />
          </div>
        </form>
      )}
    </Card>
  );
}

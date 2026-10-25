"use client";

import { useActionState } from "react";
import { TextField } from "@/components/ui/field";
import { AuthMessage } from "../../_components/auth-message";
import { AuthSubmit } from "../../_components/auth-submit";
import { passwordSignInAction } from "../../actions";
import { IDLE } from "@/lib/forms";

export function PasswordForm({ next }: { next: string }) {
  const [state, action] = useActionState(passwordSignInAction, IDLE);

  return (
    <form action={action} className="mt-6 space-y-3.5">
      <input type="hidden" name="next" value={next} />

      <TextField
        label="Work email"
        tone="on-dark"
        type="email"
        name="email"
        autoComplete="email"
        placeholder="you@acmefoods.example"
        required
      />
      <TextField
        label="Password"
        tone="on-dark"
        type="password"
        name="password"
        autoComplete="current-password"
        placeholder="••••••••"
        required
      />

      <AuthSubmit label="Sign in" pendingLabel="Signing in…" />

      {/*
        The API's own message, never replaced with something generic. For
        somebody who has not set a password it is "You haven't set a password
        yet. Sign in with a code." — advice, which AuthMessage renders in the
        quieter tone rather than as a failure.
      */}
      {state.status === "error" && <AuthMessage message={state.message} />}
    </form>
  );
}

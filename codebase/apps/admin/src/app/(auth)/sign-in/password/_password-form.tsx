"use client";

import { useActionState } from "react";
import { TextField } from "@/components/ui/field";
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
        The API's own message. For somebody who has not set a password it is
        the spec's "You haven't set a password yet. Sign in with a code." —
        which is advice, so it must not be replaced with something generic.
      */}
      {state.status === "error" && (
        <p role="alert" className="text-center text-[12.5px] font-semibold text-gold-soft">
          {state.message}
        </p>
      )}
    </form>
  );
}

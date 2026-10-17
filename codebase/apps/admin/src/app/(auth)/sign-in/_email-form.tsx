"use client";

import { useActionState } from "react";
import { TextField } from "@/components/ui/field";
import { AuthSubmit } from "../_components/auth-submit";
import { requestCodeAction } from "../actions";
import { IDLE } from "@/lib/forms";

/** Step 1\u2019s form. Client-side only so it can show the action\u2019s reply. */
export function EmailForm({ next }: { next: string }) {
  const [state, action] = useActionState(requestCodeAction, IDLE);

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
        error={
          state.status === "error" ? state.fieldErrors?.email?.[0] : undefined
        }
      />

      <AuthSubmit label="Send code" pendingLabel="Sending…" />

      {state.status === "error" && !state.fieldErrors && (
        <p role="alert" className="text-center text-[12.5px] font-semibold text-gold-soft">
          {state.message}
        </p>
      )}
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { IDLE } from "@/lib/forms";
import { advanceOrderStatusAction } from "../actions";

function Submit({ label, reference }: { label: string; reference: string }) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      variant="secondary"
      size="sm"
      disabled={pending}
      className="whitespace-nowrap"
      aria-label={`${label}: ${reference}`}
    >
      {pending ? "Saving…" : label}
    </Button>
  );
}

/**
 * A step that asks for nothing, done from the order book in one click.
 *
 * Mark as delivered since 14 Dec 2026 (decision log, D2): Acme asked for one
 * click and no confirmation. The proof that it worked is the row itself,
 * which re-renders with the Delivered pill and no button, so nothing else
 * announces success. A failure stays under the button until the next try,
 * because the row has not changed and staff need to know why.
 */
export function OneClickStep({
  reference,
  label,
}: {
  reference: string;
  label: string;
}) {
  const [state, formAction] = useActionState(advanceOrderStatusAction, IDLE);

  return (
    // Above the row's stretched link, as the copy control is.
    <form action={formAction} className="relative z-10 inline-flex flex-col items-end gap-1">
      <input type="hidden" name="reference" value={reference} />
      <Submit label={label} reference={reference} />
      {state.status === "error" && (
        <p role="alert" className="max-w-56 text-right text-xs font-semibold text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}

"use client";

import { useActionState, useRef, useState } from "react";
import { AuthMessage } from "../../_components/auth-message";
import { verifyCodeAction } from "../../actions";
import { IDLE } from "@/lib/forms";
import { CodeBoxes } from "./_code-boxes";

/**
 * The six boxes, wired to the API.
 *
 * It submits itself on the sixth digit — the spec's "signs in automatically
 * on the 6th digit" — so there is no button. A real `<form>` underneath
 * rather than a fetch, because then the redirect the action performs on
 * success is handled by the router rather than reimplemented here.
 *
 * The code is held here and posted from a hidden field, so the boxes are
 * free to empty themselves the moment they submit. That is what makes the
 * spec's "That code isn't right. Try again." immediately actionable.
 */
export function CodeEntry({ email, next }: { email: string; next: string }) {
  const [state, action, pending] = useActionState(verifyCodeAction, IDLE);
  const [code, setCode] = useState("");
  const form = useRef<HTMLFormElement>(null);

  return (
    <form ref={form} action={action} className="mt-6">
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="code" value={code} />

      <CodeBoxes
        disabled={pending}
        onComplete={(entered) => {
          setCode(entered);
          // The hidden field is updated in the same tick by React before the
          // submit is dispatched, so the form posts the code just entered.
          requestAnimationFrame(() => form.current?.requestSubmit());
        }}
      />

      {/* The API's words, which are the spec's words. An expired code is
          advice — we have already sent another — so AuthMessage renders it in
          the quieter tone rather than as a failure. */}
      {state.status === "error" && !pending && (
        <AuthMessage message={state.message} className="mt-3" />
      )}

      {pending && (
        <p
          className="mt-3 text-center text-[12.5px] text-on-dark-muted"
          aria-live="polite"
        >
          Checking your code…
        </p>
      )}
    </form>
  );
}

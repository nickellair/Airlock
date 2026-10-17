"use client";

import { useEffect, useState, useTransition } from "react";
import { resendCodeAction } from "../../actions";
import { CODE_RESEND_SECONDS } from "@app/contracts";

/**
 * "Resend code", available after 30 seconds.
 *
 * The countdown is a courtesy, not the rule: the API carries the same window
 * and will decline to send a second code inside it however many times this
 * is clicked. Having the number in one place — `CODE_RESEND_SECONDS` in the
 * contracts — is what keeps the two from drifting apart.
 */
export function ResendCode({ email }: { email: string }) {
  const [remaining, setRemaining] = useState(CODE_RESEND_SECONDS);
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (remaining === 0) return;
    const timer = setTimeout(() => setRemaining((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [remaining]);

  if (sent) {
    return (
      <span className="text-on-dark-muted" aria-live="polite">
        We&rsquo;ve sent another code.
      </span>
    );
  }

  if (remaining > 0) {
    return (
      <span className="text-on-dark-dim" aria-live="polite">
        Resend code in {remaining}s
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={pending || email === ""}
      onClick={() =>
        start(async () => {
          await resendCodeAction(email);
          setRemaining(CODE_RESEND_SECONDS);
          setSent(true);
        })
      }
      className="font-semibold text-gold-soft underline-offset-4 hover:underline disabled:opacity-60"
    >
      {pending ? "Sending…" : "Resend code"}
    </button>
  );
}

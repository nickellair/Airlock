"use client";

import { useEffect, useState } from "react";

const WAIT_SECONDS = 30;

/**
 * "Resend code", available after 30 seconds.
 *
 * The countdown is real even though sending is not: it is the part of the
 * behaviour that lives in the browser, and leaving it out would hide how the
 * screen actually behaves.
 */
export function ResendCode() {
  const [remaining, setRemaining] = useState(WAIT_SECONDS);

  useEffect(() => {
    if (remaining === 0) return;
    const timer = setTimeout(() => setRemaining((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [remaining]);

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
      onClick={() => setRemaining(WAIT_SECONDS)}
      className="font-semibold text-gold-soft underline-offset-4 hover:underline"
    >
      Resend code
    </button>
  );
}

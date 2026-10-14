"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/**
 * Catches a failure in any console route so one broken screen does not blank
 * the whole app. The message is deliberately plain: staff cannot act on a
 * stack trace, and the details are in the server log.
 */
export default function ConsoleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Card padded>
      <h2 className="font-display text-lg font-bold text-ink">
        Something went wrong
      </h2>
      <p className="mt-1.5 text-sm text-muted">
        This screen couldn&rsquo;t load. Try again, and if it keeps happening
        send the reference below to whoever is on support.
      </p>
      {error.digest && (
        <p className="mt-3 font-mono text-xs text-muted">
          Reference: {error.digest}
        </p>
      )}
      <Button variant="primary" onClick={reset} className="mt-5">
        Try again
      </Button>
    </Card>
  );
}

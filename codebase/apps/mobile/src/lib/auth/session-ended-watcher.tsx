import { useEffect, useRef } from "react";
import { onSessionEnded } from "@/lib/api/session-ended";
import { useEndSession } from "@/lib/auth/use-end-session";

/**
 * Sends the client to sign-in the moment the server stops recognising their
 * session, instead of leaving them on screens that can no longer load.
 *
 * Before this, an expired or revoked session opened straight into Shop (the
 * splash only checks that a token is stored) and every request failed, so the
 * catalogue looked empty with no way forward but finding Sign out.
 *
 * Several requests usually fail together, one per screen query, so only the
 * first starts the sign-out. The latch reopens once it has finished, ready
 * for the next session.
 */
export function SessionEndedWatcher() {
  const endSession = useEndSession();
  const ending = useRef(false);

  useEffect(
    () =>
      onSessionEnded(() => {
        if (ending.current) return;
        ending.current = true;
        void endSession({ ended: true }).finally(() => {
          ending.current = false;
        });
      }),
    [endSession],
  );

  return null;
}

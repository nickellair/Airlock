import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { auth } from "@/lib/auth/auth-client";
import { useAssistant } from "@/lib/assistant/assistant-context";
import { useCart } from "@/lib/cart/cart-context";

/**
 * Ending a session on this phone: everything it left behind goes.
 *
 * One function for both ways a session ends, the client signing out and the
 * server refusing it, so the two cannot drift apart in what they forget.
 * Signing out used to navigate and nothing else, which left the bearer token
 * in secure storage and every answered query in the cache, so the next client
 * on the device saw the previous one's catalogue.
 *
 * `ended` says the server ended it, and the sign-in screen tells the client
 * why they are there.
 */
export function useEndSession(): (options?: { ended?: boolean }) => Promise<void> {
  const queryClient = useQueryClient();
  const { reset: resetAssistant } = useAssistant();
  const { clear: clearCart } = useCart();

  return useCallback(
    async ({ ended = false } = {}) => {
      try {
        // Tells the server too, where it can still hear. A session it has
        // already ended answers 401, which signOut swallows.
        await auth.signOut();
      } finally {
        // Whatever happened on the wire, this device ends up at sign-in with
        // nothing cached from the session that just ended.
        queryClient.clear();
        // The conversation is the session's too, and a reply still on its way
        // must not land in the next client's chat.
        resetAssistant();
        // So is the cart. Its lines carry this client's prices and range, and
        // the assistant fills it, so the next client must not start with
        // them. Cleared after the reset, so a proposal still on its way
        // cannot refill it.
        clearCart();
        router.replace(ended ? { pathname: "/sign-in", params: { ended: "1" } } : "/sign-in");
      }
    },
    [queryClient, resetAssistant, clearCart],
  );
}

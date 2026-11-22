import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AssistantTurnRequest } from "@app/contracts";
import { useCart } from "@/lib/cart/cart-context";
import { askAssistant } from "@/lib/data/queries";
import {
  INITIAL_CONVERSATION,
  conversationReducer,
  pendingUserId,
  turnFailureOf,
  turnRequest,
  type Conversation,
} from "./conversation";

/**
 * The conversation with the Acme Assistant, bound to React.
 *
 * At the root, beside the cart, and not in the chat screen, for one reason: a
 * reply can arrive after the client has closed the chat. It still has to put
 * its items in the cart and land in the conversation, so that reopening the
 * chat shows it. A screen that has unmounted can do neither.
 *
 * In memory, like the cart (decision of 22 Nov): closing and reopening the
 * chat continues the conversation, quitting the app or signing out starts a
 * new one. Nothing is written to the device, and the server never gives an
 * earlier conversation back.
 */
interface AssistantValue {
  conversation: Conversation;
  /** A message is waiting for its reply. */
  pending: boolean;
  /** When the waiting began, for the "still working on it" line. */
  pendingSince: number | undefined;
  send: (text: string) => void;
  retry: (userId: string) => void;
  /** Ends the conversation and drops any reply still on its way. */
  reset: () => void;
}

const AssistantContext = createContext<AssistantValue | null>(null);

export function AssistantProvider({ children }: { children: ReactNode }) {
  const [conversation, dispatch] = useReducer(conversationReducer, INITIAL_CONVERSATION);
  const [pendingSince, setPendingSince] = useState<number>();
  const cart = useCart();

  /**
   * The latest values, for the stable actions below to read.
   *
   * The actions are built once, as the cart's are, so a memoised row can hold
   * them. They read state through these refs instead of closing over it.
   */
  const latest = useRef({ conversation, cart });
  useEffect(() => {
    latest.current = { conversation, cart };
  }, [conversation, cart]);

  const counter = useRef(0);
  /** Bumped on reset, so a reply that lands afterwards is recognised as stale. */
  const generation = useRef(0);
  const inFlight = useRef<AbortController | undefined>(undefined);

  const actions = useMemo(() => {
    const nextId = () => {
      counter.current += 1;
      return `m${counter.current}`;
    };

    /**
     * Sends one request and records what came of it.
     *
     * The controller is claimed synchronously, before anything awaits, so a
     * second tap in the same frame finds it taken. A plain call, not a React
     * Query mutation: whether a reply is on its way is already known from the
     * controller and the conversation, and a third record of it could
     * disagree with both. Never retried automatically, because every attempt
     * counts against the account's daily messages.
     */
    const deliver = async (userId: string, request: AssistantTurnRequest) => {
      const started = generation.current;
      const controller = new AbortController();
      inFlight.current = controller;
      setPendingSince(Date.now());

      try {
        const turn = await askAssistant(request, controller.signal);
        if (started !== generation.current) return;

        // The cart first, so the badge and the card agree the moment the
        // reply appears. Only ever adds or raises: see mergeProposal.
        const proposed = turn.cartProposal?.lines ?? [];
        if (proposed.length > 0) latest.current.cart.applyProposal(proposed);

        dispatch({ type: "answered", userId, id: nextId(), turn });
      } catch (error) {
        if (started !== generation.current) return;
        dispatch({ type: "failed", userId, failure: turnFailureOf(error) });
      } finally {
        if (inFlight.current === controller) {
          inFlight.current = undefined;
          setPendingSince(undefined);
        }
      }
    };

    const send = (text: string) => {
      const message = text.trim();
      const { conversation: now, cart: cartNow } = latest.current;
      // inFlight as well as the conversation: two taps can land before the
      // conversation the second one reads has been updated.
      if (!message || inFlight.current || pendingUserId(now)) return;

      // Built from the conversation as it stands before this message joins
      // it: the history is everything earlier, not including itself.
      const request = turnRequest(now, message, cartNow.lines);
      const id = nextId();

      dispatch({ type: "sent", id, text: message });
      void deliver(id, request);
    };

    const retry = (userId: string) => {
      const { conversation: now, cart: cartNow } = latest.current;
      const entry = now.entries.find(
        (candidate) => candidate.kind === "user" && candidate.id === userId,
      );
      if (entry?.kind !== "user" || entry.state !== "failed") return;
      if (inFlight.current || pendingUserId(now)) return;

      const request = turnRequest(now, entry.text, cartNow.lines, userId);
      dispatch({ type: "retried", userId });
      void deliver(userId, request);
    };

    const reset = () => {
      generation.current += 1;
      inFlight.current?.abort();
      inFlight.current = undefined;
      setPendingSince(undefined);
      dispatch({ type: "reset" });
    };

    return { send, retry, reset };
  }, []);

  const value = useMemo<AssistantValue>(
    () => ({
      conversation,
      pending: pendingUserId(conversation) !== undefined,
      pendingSince,
      ...actions,
    }),
    [conversation, pendingSince, actions],
  );

  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}

export function useAssistant(): AssistantValue {
  const value = useContext(AssistantContext);

  if (!value) {
    throw new Error(
      "useAssistant was called outside AssistantProvider. The provider is mounted in src/app/_layout.tsx.",
    );
  }

  return value;
}

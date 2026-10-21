import { useLocalSearchParams } from "expo-router";

/**
 * Which designed state a screen should render.
 *
 * Phase 1 has no state machine: a screen is a pure function of its fixtures
 * and a `state` route param. That keeps every designed state — empty cart,
 * wrong code, below the minimum order value — reachable and reviewable
 * without building the interactions first.
 *
 * An unknown or absent value always falls back, so a stale or hand-typed link
 * can never render a broken screen.
 */
export function useScreenState<const T extends readonly string[]>(
  allowed: T,
  fallback: T[number],
): T[number] {
  const { state } = useLocalSearchParams<{ state?: string }>();

  return allowed.includes(state as T[number])
    ? (state as T[number])
    : fallback;
}

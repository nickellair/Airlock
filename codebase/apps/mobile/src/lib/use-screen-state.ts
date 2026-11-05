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
 *
 * IGNORED ENTIRELY OUTSIDE DEVELOPMENT. The parameter is a review affordance,
 * and it reads from the URL, which `scheme: "airlock"` makes addressable
 * from outside the app. In a build handed to a tester that is a way to make a
 * screen contradict the data behind it: `?state=offline` on a working
 * connection, or an empty cart over a full one. Nothing breaks, which is the
 * problem, because the screenshot that comes back looks like a real defect.
 */
export function useScreenState<const T extends readonly string[]>(
  allowed: T,
  fallback: T[number],
): T[number] {
  // Called before the branch: a hook cannot sit behind a condition, and
  // `__DEV__` is constant per build so the branch below is stripped anyway.
  const { state } = useLocalSearchParams<{ state?: string }>();

  if (!__DEV__) return fallback;

  return allowed.includes(state as T[number])
    ? (state as T[number])
    : fallback;
}

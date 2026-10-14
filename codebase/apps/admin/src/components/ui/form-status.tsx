import { cn } from "@/lib/utils/cn";

export type ActionState =
  | { status: "idle" }
  | { status: "success"; message: string }
  | { status: "error"; message: string; fieldErrors?: Record<string, string[]> };

/**
 * The short "Saved" confirmation the spec asks for after every change, and the
 * error message when something fails.
 *
 * Announced politely so a screen-reader user hears the outcome — the prototype
 * showed a silent `saved` boolean in one place only.
 */
export function FormStatus({ state }: { state: ActionState }) {
  if (state.status === "idle") return null;

  return (
    <p
      role="status"
      aria-live="polite"
      className={cn(
        "text-xs font-semibold",
        state.status === "success" ? "text-ok" : "text-danger",
      )}
    >
      {state.message}
    </p>
  );
}

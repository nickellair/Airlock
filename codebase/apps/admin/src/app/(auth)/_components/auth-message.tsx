import { AlertIcon, InfoIcon } from "@/components/icons";
import { cn } from "@/lib/utils/cn";

/**
 * The sign-in card's one message slot.
 *
 * Same alert strip the console already uses for import and photo errors —
 * icon, tinted panel, left-aligned text — so a failure looks the same wherever
 * it happens. Only the colours differ, because `text-danger` and
 * `bg-tint-danger` are tuned for white cards and are unreadable on the
 * sign-in gradient. See the on-dark tokens in globals.css for the numbers.
 *
 * Two tones, because this slot does not only carry failures. "You haven't set
 * a password yet. Sign in with a code." is a next step, and rendering it in
 * alarm red tells the reader they did something wrong when they did not.
 */

/**
 * The messages that are guidance rather than failure.
 *
 * Every auth rejection leaves the API as `code: "unauthenticated"` — the same
 * code for a wrong password as for "you have no password yet" — so wording is
 * the only thing left to tell them apart. These are copied from `SAYS` in
 * apps/api/src/auth/auth.service.ts.
 *
 * If one drifts, the message renders as an error: still legible, still
 * correct, just more alarming than it needs to be. That is the safe direction
 * to fail, but the real fix is to move that wording into @app/contracts so
 * both apps read one copy of it.
 */
const ADVICE: readonly string[] = [
  "You haven't set a password yet. Sign in with a code.",
  "This code has expired. We've sent you a new one.",
];

export type AuthMessageTone = "error" | "advice";

export function toneFor(message: string): AuthMessageTone {
  return ADVICE.includes(message) ? "advice" : "error";
}

export function AuthMessage({
  message,
  tone = toneFor(message),
  className,
}: {
  message: string;
  tone?: AuthMessageTone;
  className?: string;
}) {
  const Icon = tone === "advice" ? InfoIcon : AlertIcon;

  return (
    <p
      role="alert"
      className={cn(
        "flex items-start gap-2 rounded-control px-3 py-2.5 text-[12.5px] font-semibold",
        tone === "advice"
          ? "bg-tint-on-dark-advice text-gold-soft"
          : "bg-tint-on-dark-danger text-on-dark-danger",
        className,
      )}
    >
      <Icon size={14} className="mt-px shrink-0" />
      {message}
    </p>
  );
}

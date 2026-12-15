"use client";

import {
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

/**
 * A four-stop tour that points at the sidebar.
 *
 * The first attempt was a card listing what each section contains. That is
 * educating rather than orienting, and it taught nothing the sidebar labels
 * do not already say. This lights up the real control and says what to do
 * with it, which is the difference between a tour and a brochure.
 *
 * Four stops because working memory holds about four meaningful chunks; a
 * tour of ten is remembered as none.
 *
 * Deliberately not a <dialog>: `.acme-dialog` sets `display: flex`
 * unconditionally, so a closed dialog carrying that class stays on screen —
 * which is precisely the bug the first version shipped. These are plain fixed
 * layers that unmount when the tour ends.
 */

/**
 * Bumping the version shows the tour again to everyone, which is the point:
 * when the console changes enough for these to be wrong, whoever saw the old
 * ones is exactly who needs the new ones.
 */
const SEEN_KEY = "acme.walkthrough.v2";

/** Replays the tour. Dispatched by the account menu. */
export const WALKTHROUGH_REPLAY = "acme:walkthrough-replay";

/**
 * Each stop names an action, not a container.
 *
 * "Highlight what to do, not just what exists" — a stop reading "orders live
 * here" is a label with extra steps.
 */
const STEPS = [
  {
    target: "/",
    title: "Start your morning here",
    tip: "The numbers the floor asks for, and the orders that came in overnight.",
  },
  {
    target: "/orders",
    title: "Work the order book",
    tip: "Acknowledge what is waiting, then mark each order delivered as it arrives.",
  },
  {
    target: "/clients",
    title: "Keep clients in order",
    tip: "Add an account, fix a delivery address, or change what a client may order.",
  },
  {
    target: "/users",
    title: "Decide who can do what",
    tip: "Invite Acme staff and set the permissions that sit on top of their role.",
  },
] as const;

/**
 * Reading and writing localStorage both throw in a private window, and both
 * are the kind of failure that should cost the reader nothing: a tour that
 * cannot remember being seen is a smaller problem than a console that will
 * not render.
 */
function seen(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return true;
  }
}

function remember(): void {
  try {
    window.localStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Nothing to do, and nothing worth telling the reader about.
  }
}

/** Gap between the lit control and the callout, in pixels. */
const GAP = 16;
/** How far the spotlight is cut outside the control it lights. */
const PAD = 6;

export function Walkthrough({
  showUsers,
  showClients = true,
}: {
  /** Whether the sidebar offers Users, which the last stop points at. */
  showUsers: boolean;
  /** Whether the sidebar offers Clients, which needs Manage Clients. */
  showClients?: boolean;
}) {
  /**
   * The Users stop goes with the Users link. The sidebar offers that only to
   * someone with the Manage Users switch, and a stop pointing at a screen
   * that would answer "You do not have access" is worse than no stop.
   */
  const steps = STEPS.filter(
    (stop) =>
      (showUsers || stop.target !== "/users") &&
      (showClients || stop.target !== "/clients"),
  );

  /**
   * Whether this browser has seen the tour, read the way React wants an
   * external store read: the server snapshot says "seen", so nothing renders
   * until hydration and there is no mismatch to suppress.
   */
  const unseen = useSyncExternalStore(
    () => () => {},
    () => !seen(),
    () => false,
  );

  const [step, setStep] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const [replaying, setReplaying] = useState(false);

  const hole = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);

  const open = (unseen && !dismissed) || replaying;
  const current = steps[step]!;

  useLayoutEffect(() => {
    function replay() {
      setStep(0);
      setDismissed(false);
      setReplaying(true);
    }
    window.addEventListener(WALKTHROUGH_REPLAY, replay);
    return () => window.removeEventListener(WALKTHROUGH_REPLAY, replay);
  }, []);

  /**
   * Position by writing to the DOM rather than into state. A resize would
   * otherwise be a render per frame, and measuring then setting state inside
   * an effect is the cascade React now warns about.
   */
  useLayoutEffect(() => {
    if (!open) return;

    function place() {
      const target = document.querySelector<HTMLElement>(
        `[data-tour="${current.target}"]`,
      );
      const spot = hole.current;
      const callout = card.current;
      if (!spot || !callout) return;

      if (!target) {
        // Nothing to point at. Say the words anyway, in the middle.
        spot.style.display = "none";
        callout.style.left = "50%";
        callout.style.top = "50%";
        callout.style.translate = "-50% -50%";
        return;
      }

      const box = target.getBoundingClientRect();
      spot.style.display = "";
      spot.style.top = `${box.top - PAD}px`;
      spot.style.left = `${box.left - PAD}px`;
      spot.style.width = `${box.width + PAD * 2}px`;
      spot.style.height = `${box.height + PAD * 2}px`;

      callout.style.translate = "";
      callout.style.left = `${box.right + GAP}px`;
      // Keep the whole card on screen when the stop sits near the bottom.
      const top = Math.min(
        box.top,
        window.innerHeight - callout.offsetHeight - GAP,
      );
      callout.style.top = `${Math.max(GAP, top)}px`;
    }

    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, current]);

  useLayoutEffect(() => {
    if (!open) return;

    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  });

  function close() {
    remember();
    setDismissed(true);
    setReplaying(false);
  }

  if (!open) return null;

  const last = step === steps.length - 1;

  return (
    <>
      {/* Clicking away leaves the tour. "Don't lock users into the tour." */}
      <button
        type="button"
        aria-label="Skip the walkthrough"
        className="fixed inset-0 z-40 cursor-default"
        onClick={close}
      />

      {/*
        The spotlight is a hole, not a highlight: a transparent box whose
        shadow is large enough to cover any screen dims everything except the
        control it sits over. One box, no clip-path, no canvas.
      */}
      <div
        ref={hole}
        aria-hidden="true"
        className="pointer-events-none fixed z-40 rounded-icon"
        style={{
          boxShadow: "0 0 0 9999px var(--surface-overlay)",
          outline: "2px solid var(--acme-gold)",
        }}
      />

      <div
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-labelledby="walkthrough-title"
        className="fixed z-50 w-[min(22rem,calc(100vw-2rem))] rounded-card border border-border bg-card p-5 text-ink shadow-lg"
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          Step {step + 1} of {steps.length}
        </p>

        <h2
          id="walkthrough-title"
          className="mt-2 font-display text-[17px] font-bold"
        >
          {current.title}
        </h2>
        <p className="mt-1 text-[13px] text-muted">{current.tip}</p>

        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="flex gap-1.5" aria-hidden="true">
            {steps.map((entry, index) => (
              <span
                key={entry.target}
                className={cn(
                  "size-1.5 rounded-full transition-colors",
                  index === step ? "bg-green" : "bg-border",
                )}
              />
            ))}
          </span>

          <span className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={close}>
              Skip
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => (last ? close() : setStep(step + 1))}
              autoFocus
            >
              {last ? "Finish" : "Next"}
            </Button>
          </span>
        </div>
      </div>
    </>
  );
}

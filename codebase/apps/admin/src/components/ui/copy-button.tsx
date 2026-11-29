"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "@/components/icons";
import { cn } from "@/lib/utils/cn";
import { Button } from "./button";

/**
 * The clipboard write and the "copied" moment, shared by both buttons below.
 *
 * The tick lasts 1.2 s. A row can unmount while it is still showing, e.g.
 * when a filter changes under it, so the timer is cleared on unmount.
 */
function useCopy(value: string) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Refused on an insecure origin, and deniable outright. Showing a tick
      // we have not earned would be worse than showing nothing, because the
      // whole point is to be able to trust that the value is on the clipboard.
      return;
    }

    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1200);
  }

  return { copied, copy };
}

/**
 * Puts one value on the clipboard, and says so.
 *
 * Staff retype references, SO numbers and codes into Acme's ERP all day, and
 * retyping a code is how a wrong code gets into it. This is the smallest thing
 * that removes that step.
 *
 * It is a real button rather than a click handler on the cell, for the same
 * reason DataTable uses a stretched link rather than an onClick on the row: a
 * div that reacts to clicks cannot be reached by keyboard and announces
 * nothing. It also has to be a button because the cell it sits in is often
 * already covered by the row's link.
 *
 * Quiet by default, clearer when the row is hovered, clearest when the button
 * itself is hovered or focused. It is never hidden until hover. An action that
 * only appears on hover cannot be found by anyone who has not already found
 * it, and cannot be reached at all by touch.
 */
export function CopyButton({
  value,
  label,
  className,
}: {
  value: string;
  /** Names the value in "Copy ...", e.g. "reference", "client code". */
  label: string;
  className?: string;
}) {
  const { copied, copy } = useCopy(value);

  return (
    <>
      <button
        type="button"
        onClick={() => void copy()}
        // Stays "Copy ..." even while the tick shows, so the control does not
        // rename itself under a screen reader between press and announcement.
        // The result is announced by the live region below instead.
        aria-label={`Copy ${label}`}
        className={cn(
          // z-10 is load-bearing: the row's link paints an ::after over the
          // whole row at inset-0, so without a stacking context above it this
          // button is covered and the click opens the row instead.
          "relative z-10 inline-flex shrink-0 items-center justify-center rounded-icon-sm p-1",
          "text-icon-muted transition-colors group-hover:text-muted",
          "hover:bg-sunken hover:text-ink focus-visible:text-ink",
          className,
        )}
      >
        {copied ? (
          <CheckIcon size={13} className="text-ok" />
        ) : (
          <CopyIcon size={13} />
        )}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? `${label} copied` : ""}
      </span>
    </>
  );
}

/**
 * The same copy, as a labelled button for a whole block of text rather than
 * one cell's value. The label changes to say it worked, because here the
 * button is the only thing on screen that can, and the live region repeats
 * it for a screen reader so the change of wording is not the only cue.
 */
export function CopyTextButton({
  value,
  label,
  children,
  className,
}: {
  value: string;
  /** Names the value in "Copy ..." and "... copied", e.g. "order lines". */
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  const { copied, copy } = useCopy(value);

  return (
    <>
      <Button
        type="button"
        variant="primary"
        size="sm"
        onClick={() => void copy()}
        aria-label={`Copy ${label}`}
        className={cn("min-w-28", className)}
      >
        {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
        {copied ? "Copied" : children}
      </Button>
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? `${label} copied` : ""}
      </span>
    </>
  );
}

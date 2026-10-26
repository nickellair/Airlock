"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Close an open popover on a click outside it, or on Escape.
 *
 * Shared by Menu and the account menu, which are the same interaction wearing
 * different triggers. Extracted rather than copied because getting it subtly
 * different in two places is how one of them ends up impossible to dismiss.
 *
 * `onDismiss` is held in a ref so a caller passing an inline arrow — which
 * every caller does — does not re-subscribe both listeners on every render.
 * The ref is updated in its own effect rather than during render, which is
 * both the documented pattern and what react-hooks/refs insists on.
 */
export function useDismissable(
  open: boolean,
  root: RefObject<HTMLElement | null>,
  onDismiss: () => void,
): void {
  const latest = useRef(onDismiss);

  useEffect(() => {
    latest.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!open) return;

    function dismiss(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) latest.current();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") latest.current();
    }

    document.addEventListener("mousedown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open, root]);
}

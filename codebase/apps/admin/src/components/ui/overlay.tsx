"use client";

import { useLayoutEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import { Button } from "./button";
import { XIcon } from "@/components/icons";

/**
 * Drawer and Dialog, both built on the native <dialog> element.
 *
 * Using the platform element rather than a div gives us, for free, the four
 * things that are tedious and easy to get wrong by hand: a focus trap, focus
 * restoration on close, Escape handling, and an inert background. That matters
 * here because we deliberately are not using a component library, so anything
 * the browser does correctly is something we do not have to maintain.
 *
 * These components are rendered by the server only when the URL says the
 * overlay is open (e.g. ?order=AC-841205), so mounting means opening and
 * closing means navigating back to the URL without that parameter. Keeping the
 * open state in the URL also sidesteps a Next 16 behaviour: under
 * `cacheComponents`, routes are kept mounted and hidden rather than unmounted,
 * so a boolean held in state would come back open on a Back navigation.
 *
 * Note: the enter transition is animated, the exit is not — the element
 * unmounts as soon as the route changes. Worth knowing, not worth the
 * machinery to fix.
 */
function Shell({
  returnHref,
  title,
  subtitle,
  footer,
  children,
  className,
  variant,
}: {
  /** Where closing navigates to: the same URL without the overlay param. */
  returnHref: string;
  title: string;
  subtitle?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  variant: "drawer" | "dialog";
}) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);

  /**
   * Opened on show and CLOSED on hide, and the second half is not optional.
   *
   * Under `cacheComponents` a route that is navigated away from is not
   * unmounted. Next hides it with `display: none` and keeps it in the
   * document, running effect cleanups as it goes. A modal dialog that is
   * hidden that way is still modal: the browser goes on treating everything
   * outside it as inert, so the page the user has arrived on takes no click
   * and no key until they reload. That was the freeze: any navigation that
   * left an overlay open behind it, which is every action that redirects
   * from inside one, the Back button, and a link in a drawer.
   *
   * A layout effect, as the Next guide on preserving UI state asks, so the
   * dialog is closed before the next page paints. When the route is shown
   * again the effect runs again and reopens it, which is right: the URL
   * still says the overlay is open.
   */
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (!dialog.open) dialog.showModal();

    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  function close() {
    router.push(returnHref, { scroll: false });
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="overlay-title"
      className={cn(
        "backdrop:bg-overlay text-ink",
        variant === "drawer" ? "acme-drawer" : "acme-dialog",
        className,
      )}
      // Escape fires `cancel`; take it over so closing always goes through
      // the router and the URL stays truthful.
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      // Clicking the backdrop lands on the dialog element itself.
      onClick={(event) => {
        if (event.target === ref.current) close();
      }}
    >
      <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
        <div>
          <h2 id="overlay-title" className="font-display text-lg font-bold">
            {title}
          </h2>
          {/* A div, not a p: an order's subtitle is a short list of labelled
              codes, and a list cannot sit inside a paragraph. Plain text
              renders the same either way. */}
          {subtitle && <div className="mt-0.5 text-xs text-muted">{subtitle}</div>}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={close}
          aria-label="Close"
          className="-mr-1 -mt-1"
        >
          <XIcon size={16} />
        </Button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

      {footer && (
        <footer className="flex items-center justify-end gap-2 border-t border-border px-5 py-3">
          {footer}
        </footer>
      )}
    </dialog>
  );
}

/** Slides in from the right. For inspecting and editing one record. */
export function Drawer(props: Omit<React.ComponentProps<typeof Shell>, "variant">) {
  return <Shell {...props} variant="drawer" />;
}

/** Centred. For focused, short tasks. */
export function Dialog(props: Omit<React.ComponentProps<typeof Shell>, "variant">) {
  return <Shell {...props} variant="dialog" />;
}

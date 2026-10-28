"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import {
  ChevronDownIcon,
  FileIcon,
  InfoIcon,
  LogOutIcon,
  UserIcon,
} from "@/components/icons";
import { WALKTHROUGH_REPLAY } from "./walkthrough";
import { useDismissable } from "@/components/ui/use-dismissable";
import { initial } from "@/lib/format";
import { cn } from "@/lib/utils/cn";

/**
 * Who is signed in, at the end of the top bar.
 *
 * It used to be a card at the foot of the sidebar. The top-right corner is
 * where people look for their own account, and it keeps the sidebar to one
 * job — navigation.
 *
 * The trigger is styled with the `*-top-bar` tokens rather than the general
 * surface ones, because the top bar is the one surface the three themes
 * genuinely disagree about: Semi-dark makes it green while the content behind
 * stays light. The dropdown itself is a popover on the content layer, so it
 * uses the ordinary card tokens.
 */
export function AccountMenu({
  name,
  role,
  onSignOut,
}: {
  name: string;
  role: string;
  /** The sign-out Server Action, passed in so this stays presentational. */
  onSignOut: () => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useDismissable(open, root, () => setOpen(false));

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((shown) => !shown)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account: ${name}`}
        className="flex items-center gap-2.5 rounded-control px-2 py-1.5 text-left transition-colors hover:bg-top-bar-control"
      >
        <span
          aria-hidden="true"
          className="grid size-9 flex-none place-items-center rounded-icon bg-gold text-[12px] font-extrabold text-on-gold"
        >
          {initial(name)}
        </span>

        {/* The name is dropped on narrow screens; the initial still identifies
            who is signed in, and the accessible name carries it regardless. */}
        <span className="hidden min-w-0 leading-tight sm:block">
          <span className="block truncate text-[13px] font-bold text-ink-top-bar">
            {name}
          </span>
          <span className="block truncate text-[10.5px] text-muted-top-bar">
            {role}
          </span>
        </span>

        <ChevronDownIcon
          size={14}
          className={cn(
            "flex-none text-muted-top-bar transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1.5 w-48 overflow-hidden rounded-card border border-border bg-card py-1 shadow-lg"
        >
          <Link
            role="menuitem"
            href="/account"
            aria-current={pathname === "/account" ? "page" : undefined}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 px-3 py-2 text-[13px] text-ink hover:bg-sunken"
          >
            <UserIcon size={15} className="flex-none text-icon-muted" />
            Account
          </Link>

          <Link
            role="menuitem"
            href="/docs"
            aria-current={pathname.startsWith("/docs") ? "page" : undefined}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 px-3 py-2 text-[13px] text-ink hover:bg-sunken"
          >
            <FileIcon size={15} className="flex-none text-icon-muted" />
            Docs
          </Link>

          {/* Without this, dismissing the tour once makes it unreachable —
              which matters most to whoever is about to demonstrate it. */}
          <button
            role="menuitem"
            type="button"
            onClick={() => {
              setOpen(false);
              window.dispatchEvent(new Event(WALKTHROUGH_REPLAY));
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink hover:bg-sunken"
          >
            <InfoIcon size={15} className="flex-none text-icon-muted" />
            Walkthrough
          </button>

          {/*
            A form, not a link: signing out revokes the session at the API and
            clears the cookie, which is a write. The prototype's link only
            looked like it did something.

            Note what is missing: this row does not close the menu. Closing it
            unmounts the form between the click and the submit event, so the
            Server Action never runs and the button silently does nothing.
            The redirect takes the whole menu with it a moment later anyway.
          */}
          <form action={onSignOut}>
            <button
              role="menuitem"
              type="submit"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-ink hover:bg-sunken"
            >
              <LogOutIcon size={15} className="flex-none text-icon-muted" />
              Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

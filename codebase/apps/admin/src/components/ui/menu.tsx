"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDownIcon } from "@/components/icons";
import { Button } from "./button";
import { cn } from "@/lib/utils/cn";

/**
 * A button that opens a short list of links.
 *
 * Used by Import and Export, which both offer a handful of destinations and
 * neither of which is worth a dialog. Deliberately links rather than
 * buttons: an export is a file to download and an import window is a URL,
 * so both should be middle-clickable and copyable.
 *
 * Not built on `<details>`, which cannot be dismissed by clicking away or
 * pressing Escape without the same listeners anyway, and which announces
 * itself as a disclosure rather than a menu.
 */
export function Menu({
  label,
  icon,
  variant,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  variant?: React.ComponentProps<typeof Button>["variant"];
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function dismiss(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <Button
        variant={variant}
        onClick={() => setOpen((shown) => !shown)}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        {icon}
        {label}
        <ChevronDownIcon
          size={14}
          className={cn("transition-transform", open && "rotate-180")}
        />
      </Button>

      {open && (
        <div
          role="menu"
          onClick={() => setOpen(false)}
          className="absolute right-0 z-20 mt-1.5 w-64 overflow-hidden rounded-card border border-border bg-card py-1 shadow-lg"
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function MenuSection({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="py-1 first:pt-0">
      <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
        {label}
      </p>
      {children}
    </div>
  );
}

/**
 * A plain anchor, not `next/link`, because the download links point at a
 * route handler that answers with a spreadsheet — the client router would
 * try to treat that as a page.
 */
export function MenuLink({
  href,
  hint,
  download,
  children,
}: {
  href: string;
  hint?: string;
  download?: boolean;
  children: React.ReactNode;
}) {
  return (
    <a
      role="menuitem"
      href={href}
      download={download}
      className="block px-3 py-1.5 hover:bg-sunken"
    >
      <span className="block text-[13px] text-ink">{children}</span>
      {hint && <span className="block text-[11px] text-muted">{hint}</span>}
    </a>
  );
}

export function MenuNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="border-t border-border px-3 pb-1 pt-2 text-[11px] text-muted">
      {children}
    </p>
  );
}

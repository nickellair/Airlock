"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SearchIcon } from "@/components/icons";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils/cn";
import type { SearchResult } from "@/lib/data/search";
import { searchAction } from "./search-action";

/**
 * Global search (⌘K), as the spec's "search anything".
 *
 * This is the one widget in the app with hand-rolled ARIA, because there is no
 * HTML element for a combobox. The roles below are what a screen reader needs
 * to announce "12 results" and read the highlighted one as you arrow through:
 *
 *   input  role=combobox + aria-expanded + aria-controls + aria-activedescendant
 *   list   role=listbox
 *   item   role=option  + aria-selected
 *
 * Note the results are <div role="option">, not buttons: a button inside a
 * listbox is invalid and makes Tab walk every result. The prototype used
 * nested buttons.
 */
export function CommandPalette() {
  const router = useRouter();
  const listboxId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [active, setActive] = useState(0);
  const [, startTransition] = useTransition();

  // ⌘K from anywhere, Escape to leave.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;

    const timer = setTimeout(() => {
      startTransition(async () => {
        const found = await searchAction(query);
        setResults(found);
        setActive(0);
      });
    }, 120);

    return () => clearTimeout(timer);
  }, [open, query]);

  function close() {
    setOpen(false);
    setQuery("");
  }

  function go(result: SearchResult | undefined) {
    if (!result) return;
    close();
    router.push(result.href);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      // Clamp rather than wrap: wrapping past the end disorients.
      setActive((current) => Math.min(current + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => Math.max(current - 1, 0));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActive(results.length - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(results[active]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  }

  const groups = results.reduce<Map<string, SearchResult[]>>((map, result) => {
    map.set(result.group, [...(map.get(result.group) ?? []), result]);
    return map;
  }, new Map());

  let index = -1;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-control border border-border bg-card px-3 py-2 text-[13px] text-muted transition-colors hover:border-green"
      >
        <SearchIcon size={15} />
        Search anything
        <Kbd>⌘K</Kbd>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh]">
          <div
            className="absolute inset-0 bg-overlay"
            onClick={close}
            aria-hidden="true"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search"
            className="relative w-[560px] max-w-[92vw] overflow-hidden rounded-card border border-border bg-card shadow-long"
          >
            <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
              <SearchIcon size={16} className="text-icon-muted" />
              <input
                ref={inputRef}
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Orders, clients, products…"
                aria-label="Search orders, clients and products"
                role="combobox"
                aria-expanded={true}
                aria-controls={listboxId}
                aria-autocomplete="list"
                aria-activedescendant={
                  results[active] ? `${listboxId}-${active}` : undefined
                }
                className="w-full bg-transparent text-[14px] text-ink outline-none placeholder:text-muted"
              />
            </div>

            <p aria-live="polite" className="sr-only">
              {results.length} {results.length === 1 ? "result" : "results"}
            </p>

            <div
              id={listboxId}
              role="listbox"
              aria-label="Search results"
              className="max-h-[52vh] overflow-y-auto py-1.5"
            >
              {results.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted">
                  Nothing matches “{query}”.
                </p>
              ) : (
                [...groups.entries()].map(([group, items]) => (
                  <div key={group} role="group" aria-label={group}>
                    <p className="px-4 pb-1 pt-2.5 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-muted">
                      {group}
                    </p>
                    {items.map((result) => {
                      index += 1;
                      const current = index;

                      return (
                        <div
                          key={result.id}
                          id={`${listboxId}-${current}`}
                          role="option"
                          aria-selected={current === active}
                          onClick={() => go(result)}
                          onMouseMove={() => setActive(current)}
                          className={cn(
                            "cursor-pointer px-4 py-2",
                            current === active && "bg-sunken",
                          )}
                        >
                          <p className="text-[13px] font-semibold text-ink">
                            {result.title}
                          </p>
                          <p className="text-xs text-muted">{result.subtitle}</p>
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center gap-3 border-t border-border px-4 py-2 text-[10.5px] text-muted">
              <span>
                <Kbd>↑</Kbd> <Kbd>↓</Kbd> to move
              </span>
              <span>
                <Kbd>↵</Kbd> to open
              </span>
              <span>
                <Kbd>esc</Kbd> to close
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useId, useRef } from "react";
import { SearchIcon } from "@/components/icons";

/**
 * Search box that writes to the URL.
 *
 * The query living in the URL is what lets the table itself stay a server
 * component: this is the only client code involved in filtering.
 *
 * Deliberately uncontrolled. Holding the text in state would mean syncing it
 * back from the URL in an effect, which cascades renders; `defaultValue` seeds
 * it once from the URL and the debounce writes back. The trade-off is that a
 * query cleared from elsewhere on the page does not blank this box until the
 * component remounts — acceptable for a filter, and far less machinery.
 */
export function SearchInput({
  placeholder,
  paramName = "q",
  label,
}: {
  placeholder: string;
  paramName?: string;
  /** Accessible name, e.g. "Search orders". */
  label: string;
}) {
  const id = useId();
  const router = useRouter();
  const params = useSearchParams();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function commit(value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(paramName, value);
    else next.delete(paramName);
    // A new search starts from the first page again.
    next.delete("page");

    const query = next.toString();
    router.replace(query ? `?${query}` : "?", { scroll: false });
  }

  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <SearchIcon
        size={16}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-icon-muted"
      />
      <input
        id={id}
        type="search"
        defaultValue={params.get(paramName) ?? ""}
        placeholder={placeholder}
        onChange={(event) => {
          const { value } = event.target;
          clearTimeout(timer.current);
          timer.current = setTimeout(() => commit(value), 250);
        }}
        className="w-72 rounded-control border border-border bg-card py-2 pl-9 pr-3 text-[13px] text-ink placeholder:text-muted transition-colors focus:border-green"
      />
    </div>
  );
}

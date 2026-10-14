"use client";

import { useId } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Select } from "./field";

/**
 * A dropdown filter that writes to the URL.
 *
 * Same reasoning as SearchInput: keeping the filter in the URL is what lets
 * the table stay a server component, and makes a filtered view shareable.
 * Choosing an option resets to page 1, because page 3 of a different filter
 * is rarely what anyone wants.
 */
export function FilterSelect({
  label,
  paramName,
  options,
  allLabel = "All",
}: {
  /** Accessible name, e.g. "Filter by category". */
  label: string;
  paramName: string;
  options: readonly { value: string; label: string }[];
  allLabel?: string;
}) {
  const id = useId();
  const router = useRouter();
  const params = useSearchParams();

  return (
    <>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Select
        id={id}
        className="w-auto min-w-44"
        defaultValue={params.get(paramName) ?? ""}
        onChange={(event) => {
          const next = new URLSearchParams(params.toString());
          if (event.target.value) next.set(paramName, event.target.value);
          else next.delete(paramName);
          next.delete("page");

          const query = next.toString();
          router.replace(query ? `?${query}` : "?", { scroll: false });
        }}
      >
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </>
  );
}

"use client";

import { useState } from "react";
import { ALWAYS_EVERY_DIVISION, type Role } from "@app/contracts";
import { Eyebrow } from "@/components/ui/eyebrow";
import { Switch } from "@/components/ui/field";

/**
 * Which divisions of the catalogue this person works with (7 Dec 2026).
 *
 * The same switch rows as Permissions above, because it is the same kind of
 * decision. All divisions comes first and is on for everyone to begin with,
 * so a division Acme adds later is open to them without anyone coming back
 * here. Turning it off reveals one switch per division, all on, so the
 * Administrator removes what to withhold rather than rebuilding the list.
 *
 * An Administrator always has every division. Rather than switches that
 * would do nothing, their panel says so.
 *
 * Catalogue only, as Acme asked: products, their imports and exports, and
 * adding them to a client's range. Clients and orders are not affected,
 * which the hint says, because "division access" alone sounds wider.
 */
export function DivisionAccessFields({
  role,
  access,
  divisions,
  error,
}: {
  /** The saved role. A role changed in this form applies once saved. */
  role: Role;
  /** Null for every division. */
  access: string[] | null;
  /** Every division in the catalogue. */
  divisions: string[];
  error?: string;
}) {
  const [all, setAll] = useState(access === null);

  // A division someone was given that no product uses any more still shows,
  // so saving this form never quietly drops it.
  const choices = [...new Set([...divisions, ...(access ?? [])])].sort((a, b) =>
    a.localeCompare(b),
  );

  return (
    <fieldset>
      <Eyebrow as="legend">Divisions</Eyebrow>

      {ALWAYS_EVERY_DIVISION.has(role) ? (
        <p className="mt-2 text-xs text-muted">
          Administrators always work with every division.
        </p>
      ) : (
        <>
          <p className="mt-1 text-xs text-muted">
            Which products they can see, edit, import and add to a client&apos;s
            range. Clients and orders are not affected.
          </p>

          <div className="mt-1 divide-y divide-border">
            <Switch
              name="allDivisions"
              label="All divisions, including new ones"
              checked={all}
              onChange={(event) => setAll(event.target.checked)}
            />

            {!all &&
              choices.map((division) => (
                <Switch
                  key={division}
                  name="divisions"
                  value={division}
                  label={division}
                  // Coming from All, every division starts on.
                  defaultChecked={access === null || access.includes(division)}
                  className="pl-4"
                />
              ))}
          </div>

          {error && (
            <p role="alert" className="mt-1 text-xs font-medium text-danger">
              {error}
            </p>
          )}
        </>
      )}
    </fieldset>
  );
}

"use client";

import { SelectField, TextField } from "@/components/ui/field";
import type { ClientDraft } from "./wizard-types";

/** Step 2: commercial terms and who looks after the account. */
export function AccountStep({
  draft,
  onChange,
  accountManagers,
}: {
  draft: ClientDraft;
  onChange: (patch: Partial<ClientDraft>) => void;
  accountManagers: readonly { id: string; name: string }[];
}) {
  return (
    <div className="space-y-4">
      <TextField
        label="Payment terms"
        value={draft.paymentTerms}
        onChange={(event) => onChange({ paymentTerms: event.target.value })}
        hint="Free text, e.g. 30 days from invoice."
      />
      <SelectField
        label="Account manager"
        value={draft.accountManagerId}
        onChange={(event) => onChange({ accountManagerId: event.target.value })}
        hint="The Acme staff member who looks after this client."
      >
        <option value="">Not assigned</option>
        {accountManagers.map((manager) => (
          <option key={manager.id} value={manager.id}>
            {manager.name}
          </option>
        ))}
      </SelectField>

      <p className="rounded-control bg-sunken p-3 text-xs text-muted">
        No password is set here. The client signs in with a 6-digit code sent to
        their email, and nobody can sign themselves up.
      </p>
    </div>
  );
}

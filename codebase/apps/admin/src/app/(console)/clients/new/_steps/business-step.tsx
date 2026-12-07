"use client";

import { TextField } from "@/components/ui/field";
import type { ClientDraft } from "./wizard-types";

/** Step 1: who the business is. Company name, code and email are required. */
export function BusinessStep({
  draft,
  onChange,
  errors,
}: {
  draft: ClientDraft;
  onChange: (patch: Partial<ClientDraft>) => void;
  errors: Record<string, string[]> | undefined;
}) {
  return (
    <div className="space-y-4">
      <TextField
        label="Company name"
        value={draft.name}
        onChange={(event) => onChange({ name: event.target.value })}
        error={errors?.name?.at(0)}
        required
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Client code"
          value={draft.code}
          onChange={(event) =>
            onChange({ code: event.target.value.toUpperCase() })
          }
          placeholder="GLC-1-0001"
          hint="Unique. Imports match on this."
          error={errors?.code?.at(0)}
          required
        />
        <TextField
          label="Contact name"
          value={draft.contactName}
          onChange={(event) => onChange({ contactName: event.target.value })}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Email"
          type="email"
          value={draft.email}
          onChange={(event) => onChange({ email: event.target.value })}
          hint="Where the welcome email and sign-in codes go."
          error={errors?.email?.at(0)}
          required
        />
        <TextField
          label="Phone"
          value={draft.phone}
          onChange={(event) => onChange({ phone: event.target.value })}
        />
      </div>
    </div>
  );
}

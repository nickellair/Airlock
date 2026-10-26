"use client";

import { Eyebrow } from "@/components/ui/eyebrow";
import type { ClientDraft } from "./wizard-types";

/** Step 4: read it back before anything is written. */
function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-[13px]">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium text-ink">{value || "—"}</dd>
    </div>
  );
}

export function ReviewStep({
  draft,
  accountManagers,
}: {
  draft: ClientDraft;
  accountManagers: readonly { id: string; name: string }[];
}) {
  const manager = accountManagers.find(
    (candidate) => candidate.id === draft.accountManagerId,
  );

  return (
    <div className="space-y-5">
      <section>
        <Eyebrow as="h3">Business</Eyebrow>
        <dl className="mt-1 divide-y divide-border">
          <Row label="Company name" value={draft.name} />
          <Row label="Client code" value={draft.code} />
          <Row label="Contact" value={draft.contactName} />
          <Row label="Email" value={draft.email} />
          <Row label="Phone" value={draft.phone} />
        </dl>
      </section>

      <section>
        <Eyebrow as="h3">Account</Eyebrow>
        <dl className="mt-1 divide-y divide-border">
          <Row label="Payment terms" value={draft.paymentTerms} />
          <Row label="Account manager" value={manager?.name ?? ""} />
        </dl>
      </section>

      <section>
        <Eyebrow as="h3">
          Delivery ({draft.addresses.length}{" "}
          {draft.addresses.length === 1 ? "address" : "addresses"})
        </Eyebrow>
        <ul className="mt-2 space-y-2">
          {draft.addresses.map((address, index) => (
            <li
              key={index}
              className="rounded-control border border-border bg-card p-3 text-[13px]"
            >
              <p className="font-semibold text-ink">{address.label || "—"}</p>
              <p className="text-muted">{address.line}</p>
              {address.area && <p className="text-muted">{address.area}</p>}
            </li>
          ))}
        </ul>
      </section>

      <p className="rounded-control bg-sunken p-3 text-xs text-muted">
        Creating the client sends them a welcome email. Next, add their approved
        products — a client can only order what you approve for them.
      </p>
    </div>
  );
}

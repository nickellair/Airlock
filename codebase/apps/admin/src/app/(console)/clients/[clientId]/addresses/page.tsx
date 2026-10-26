import { notFound } from "next/navigation";
import { MapPinIcon, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Eyebrow } from "@/components/ui/eyebrow";
import { canManageAddresses, requireSession } from "@/lib/auth/session";
import { getClient } from "@/lib/data";
import { TransferBar, TransferPanel } from "@/components/domain/transfer";
import { removeAddressAction } from "../actions";
import { AddAddressForm } from "../_components/add-address-form";

/**
 * Tab 2: delivery addresses.
 *
 * Decision D3 (agreed): only an Administrator may add, edit or remove one.
 * Everyone else sees the list read-only, with a line saying why.
 */
export default async function ClientAddressesPage({
  params,
  searchParams,
}: PageProps<"/clients/[clientId]/addresses">) {
  const { clientId } = await params;
  const [client, session] = await Promise.all([
    getClient(clientId),
    requireSession(),
  ]);

  if (!client) notFound();

  const mayEdit = canManageAddresses(session);
  const href = `/clients/${clientId}/addresses`;
  const scope = { code: client.code, name: client.name };

  return (
    <div className="space-y-5">
      {mayEdit && (
        <div className="flex justify-end">
          <TransferBar
            kinds={["addresses"]}
            returnHref={href}
            exportKind={null}
          />
        </div>
      )}

      {client.addresses.length === 0 ? (
        <EmptyState
          title="No addresses yet."
          hint="An order is delivered to exactly one address, so a client needs at least one."
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {client.addresses.map((address) => (
            <li
              key={address.id}
              className="rounded-card border border-border bg-card p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                    <MapPinIcon size={14} className="text-icon-muted" />
                    {address.label}
                  </p>
                  <p className="mt-1 text-[13px] text-muted">{address.line}</p>
                  {address.area && (
                    <p className="text-[13px] text-muted">{address.area}</p>
                  )}
                  {address.siteContact && (
                    <p className="mt-1.5 text-xs text-muted">
                      {address.siteContact}
                      {address.phone ? ` · ${address.phone}` : ""}
                    </p>
                  )}
                </div>

                {mayEdit && (
                  <form action={removeAddressAction}>
                    <input type="hidden" name="clientId" value={client.id} />
                    <input type="hidden" name="addressId" value={address.id} />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="sm"
                      aria-label={`Remove ${address.label}`}
                    >
                      <TrashIcon size={14} />
                    </Button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {mayEdit ? (
        <div>
          <Eyebrow className="mb-2">Add an address</Eyebrow>
          <AddAddressForm clientId={client.id} />
        </div>
      ) : (
        <p className="rounded-control bg-sunken p-3 text-xs text-muted">
          Only an administrator can change delivery addresses.
        </p>
      )}

      <TransferPanel
        param={(await searchParams).import}
        returnHref={href}
        onlyClient={scope}
      />
    </div>
  );
}

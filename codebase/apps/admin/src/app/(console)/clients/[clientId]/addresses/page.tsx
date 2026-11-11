import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ClockIcon, EditIcon, MapPinIcon, TrashIcon } from "@/components/icons";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Eyebrow } from "@/components/ui/eyebrow";
import { canManageAddresses, requireSession } from "@/lib/auth/session";
import { getClient } from "@/lib/data";
import { nameAddress } from "@/lib/domain/address";
import { TransferBar, TransferPanel } from "@/components/domain/transfer";
import { removeAddressAction } from "../actions";
import { AddAddressForm } from "../_components/add-address-form";
import { AddressHistory } from "../_components/address-history";
import { EditAddressForm } from "../_components/edit-address-form";

/** `?edit=` and `?history=` name one address each. Anything else is noise. */
function one(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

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
  const [client, session, search] = await Promise.all([
    getClient(clientId),
    requireSession(),
    searchParams,
  ]);

  if (!client) notFound();

  const mayEdit = canManageAddresses(session);
  const href = `/clients/${clientId}/addresses`;
  const scope = { code: client.code, name: client.name };
  const editingId = mayEdit ? one(search.edit) : undefined;
  const historyId = one(search.history);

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
          {client.addresses.map((address) => {
            const naming = nameAddress(address);
            return (
            <li
              key={address.id}
              className="rounded-card border border-border bg-card p-4"
            >
              {editingId === address.id ? (
                <EditAddressForm
                  clientId={client.id}
                  address={address}
                  cancelHref={href}
                />
              ) : (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                        <MapPinIcon size={14} className="text-icon-muted" />
                        {naming.heading}
                        {naming.headingIsCode && (
                          <span className="text-xs font-normal text-muted">
                            ship-to code
                          </span>
                        )}
                      </p>
                      {naming.code && (
                        <p className="text-xs text-muted">Code {naming.code}</p>
                      )}
                      <p className="mt-1 text-[13px] text-muted">
                        {address.line}
                      </p>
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

                    {/* History is not an Administrator-only act, so it sits
                        outside the mayEdit branch: anyone who may open the
                        client may see what happened to it. */}
                    <div className="flex shrink-0 items-center gap-0.5">
                      <ButtonLink
                        href={
                          historyId === address.id
                            ? href
                            : `${href}?history=${address.id}`
                        }
                        variant="ghost"
                        size="sm"
                        aria-label={
                          historyId === address.id
                            ? `Hide the history of ${address.label}`
                            : `History of ${address.label}`
                        }
                      >
                        <ClockIcon size={14} />
                      </ButtonLink>

                      {mayEdit && (
                        <>
                          <ButtonLink
                            href={`${href}?edit=${address.id}`}
                            variant="ghost"
                            size="sm"
                            aria-label={`Edit ${address.label}`}
                          >
                            <EditIcon size={14} />
                          </ButtonLink>

                          <form action={removeAddressAction}>
                            <input
                              type="hidden"
                              name="clientId"
                              value={client.id}
                            />
                            <input
                              type="hidden"
                              name="addressId"
                              value={address.id}
                            />
                            <Button
                              type="submit"
                              variant="ghost"
                              size="sm"
                              aria-label={`Remove ${address.label}`}
                            >
                              <TrashIcon size={14} />
                            </Button>
                          </form>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Its own boundary. An uncached read that is not under one
                      stops the whole route prerendering. */}
                  {historyId === address.id && (
                    <Suspense
                      fallback={
                        <p className="mt-3 border-t border-border pt-3 text-xs text-muted">
                          Loading history…
                        </p>
                      }
                    >
                      <AddressHistory
                        clientId={client.id}
                        addressId={address.id}
                      />
                    </Suspense>
                  )}
                </>
              )}
            </li>
            );
          })}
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
        param={search.import}
        returnHref={href}
        onlyClient={scope}
      />
    </div>
  );
}

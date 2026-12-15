import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs } from "@/components/ui/tabs";
import { can, requireSession } from "@/lib/auth/session";
import { getClient, listApprovedProducts } from "@/lib/data";

/**
 * The client page shell: header plus four tabs.
 *
 * Each tab is a real route rather than local state. They show genuinely
 * different datasets — the approved range alone is ~195 rows and paginates
 * independently — and the spec treats them as pages, so they should be
 * linkable and refreshable.
 */
export default async function ClientLayout({
  children,
  params,
}: LayoutProps<"/clients/[clientId]">) {
  const { clientId } = await params;

  // A client page reads nothing a default Operations account may read.
  if (!can(await requireSession(), "manageClients")) {
    return (
      <EmptyState
        title="You do not have access to Clients."
        hint="Clients need the Manage Clients switch. Ask an Administrator if you need it."
      />
    );
  }

  const client = await getClient(clientId);

  if (!client) notFound();

  const approved = await listApprovedProducts(clientId, { page: 1 });
  const base = `/clients/${clientId}`;

  return (
    <div>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Avatar name={client.name} />
          <div>
            <h2 className="font-display text-xl font-bold text-ink">
              {client.name}
            </h2>
            <p className="mt-0.5 flex items-center gap-2 text-xs text-muted">
              {client.code}
              <Badge tone={client.status === "active" ? "green" : "danger"}>
                {client.status === "active" ? "Active" : "Inactive"}
              </Badge>
            </p>
          </div>
        </div>

        <ButtonLink href="/clients" variant="secondary" size="sm">
          ← All clients
        </ButtonLink>
      </header>

      <div className="overflow-hidden rounded-card border border-border bg-card">
        {/* Tabs read the pathname to mark the active one, which is request-time
            URL data — under cacheComponents that has to be inside Suspense or
            it opts the whole route out of prerendering. */}
        <Suspense fallback={<div className="h-11 border-b border-border" />}>
          <Tabs
            label="Client sections"
            items={[
              { href: base, label: "Details" },
              {
                href: `${base}/addresses`,
                label: "Addresses",
                count: client.addresses.length,
              },
              {
                href: `${base}/products`,
                label: "Approved products",
                count: approved.total,
              },
              { href: `${base}/orders`, label: "Orders" },
            ]}
          />
        </Suspense>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

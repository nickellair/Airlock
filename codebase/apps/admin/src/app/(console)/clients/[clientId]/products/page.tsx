import { notFound } from "next/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { Table, Tbody, Th, Thead, Tr } from "@/components/ui/table";
import { can, requireSession } from "@/lib/auth/session";
import {
  approvedQuerySchema,
  getClient,
  listApprovedProducts,
  parseQuery,
} from "@/lib/data";
import { TransferBar, TransferPanel } from "@/components/domain/transfer";
import { ApprovedPriceRow } from "../_components/approved-price-row";

/**
 * Tab 3: the client's approved range — the spec calls this the most important
 * tab, and it is the only place a client's prices are set.
 *
 * Paginated at 50: Copper Pot Kitchen has ~195 of these, and every row carries
 * two inputs, so rendering them all would mean hundreds of client components
 * for no benefit.
 */
export default async function ClientProductsPage({
  params,
  searchParams,
}: PageProps<"/clients/[clientId]/products">) {
  const { clientId } = await params;
  const [client, session] = await Promise.all([
    getClient(clientId),
    requireSession(),
  ]);

  if (!client) notFound();

  const query = parseQuery(approvedQuerySchema, await searchParams);
  const { rows, total, page, pageSize } = await listApprovedProducts(
    clientId,
    query,
  );
  const canEdit = can(session, "managePricing");
  const href = `/clients/${clientId}/products`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchInput
          label="Search this client's products"
          placeholder="Name or code…"
        />

        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs text-muted">
            {total} approved {total === 1 ? "product" : "products"}
            {canEdit ? " · prices are fixed for the client" : " · read only"}
          </p>
          {/* The spec puts this import on both doors: every client from the
              Clients list, or one client from their own tab. */}
          <TransferBar
            kinds={["approvedProducts", "priceSheet"]}
            returnHref={href}
            exportKind={null}
          />
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No products match."
          hint="A client can only order what is approved for them here."
        />
      ) : (
        <div className="-mx-5 overflow-hidden border-y border-border">
          <Table caption={`Products approved for ${client.name}`}>
            <Thead>
              <Tr className="hover:bg-table-head">
                <Th>Product</Th>
                <Th align="right">Base</Th>
                <Th align="right">Client price &amp; MOQ</Th>
                <Th align="right">Price</Th>
                <Th align="right">
                  <span className="sr-only">Remove</span>
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {rows.map((row) => (
                <ApprovedPriceRow
                  key={row.productId}
                  clientId={clientId}
                  row={row}
                  canEdit={canEdit}
                />
              ))}
            </Tbody>
          </Table>
          <Pagination
            page={page}
            pageSize={pageSize}
            total={total}
            hrefForPage={(next) =>
              `/clients/${clientId}/products?${new URLSearchParams({
                ...(query.q ? { q: query.q } : {}),
                ...(next > 1 ? { page: String(next) } : {}),
              }).toString()}`
            }
          />
        </div>
      )}

      <TransferPanel
        param={(await searchParams).import}
        returnHref={href}
        onlyClient={{ code: client.code, name: client.name }}
      />
    </div>
  );
}

import { notFound } from "next/navigation";
import { PlusIcon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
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
import { AddProductsDialog } from "../_components/add-products-dialog";

/** `?add=` and `?pq=` name one value each; `?id=` may repeat. */
function one(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function many(value: string | string[] | undefined): string[] {
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
}

/**
 * What the picker did, said once on the way back.
 *
 * The API writes with `skipDuplicates`, so asking for three and getting two
 * is a real outcome rather than an error: somebody approved one of them in
 * another tab. Saying "3 added" either way would be a small lie.
 */
function addedMessage(added: number, of: number): string {
  const noun = added === 1 ? "product" : "products";
  if (added === of) return `${added} ${noun} added.`;
  if (added === 0) {
    return of === 1
      ? "That product was already in this range."
      : "Those products were already in this range.";
  }
  return `${added} of ${of} added. The rest were already in this range.`;
}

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

  const search = await searchParams;
  const query = parseQuery(approvedQuerySchema, search);
  const { rows, total, page, pageSize } = await listApprovedProducts(
    clientId,
    query,
  );
  const canEdit = can(session, "managePricing");
  const href = `/clients/${clientId}/products`;
  const addStep = canEdit ? one(search.add) : undefined;
  const added = Number(one(search.added));
  const askedFor = Number(one(search.of));

  return (
    <div className="space-y-4">
      {Number.isFinite(added) && Number.isFinite(askedFor) && askedFor > 0 && (
        <p
          role="status"
          className="rounded-control bg-tint-ok p-3 text-xs text-ok"
        >
          {addedMessage(added, askedFor)}
        </p>
      )}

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
          {canEdit && (
            <ButtonLink href={`${href}?add=select`} variant="primary" size="sm">
              <PlusIcon size={14} />
              Add products
            </ButtonLink>
          )}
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

      {(addStep === "select" || addStep === "review") && (
        <AddProductsDialog
          clientId={clientId}
          clientName={client.name}
          step={addStep}
          query={one(search.pq) ?? ""}
          selected={many(search.id)}
          returnHref={href}
        />
      )}

      <TransferPanel
        param={search.import}
        returnHref={href}
        onlyClient={{ code: client.code, name: client.name }}
      />
    </div>
  );
}

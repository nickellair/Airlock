import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ClockIcon, PlusIcon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { Table, Tbody, Th, Thead, Tr } from "@/components/ui/table";
import { canAccessDivision } from "@app/contracts";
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
import { RangeHistory } from "../_components/range-history";

/** `?add=`, `?pq=` and `?pp=` name one value each; `?id=` may repeat. */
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
  // A page of the picker is submitted with `pp` and no `add` (see
  // add-products-dialog.tsx), so `pp` alone still means step 1 is open.
  const addStep = canEdit
    ? (one(search.add) ?? (one(search.pp) ? "select" : undefined))
    : undefined;
  const pickerPage = Math.max(1, Number.parseInt(one(search.pp) ?? "1", 10) || 1);
  const showHistory = one(search.history) === "1";
  const historyPage = Math.max(1, Number(one(search.hpage)) || 1);

  /**
   * Every link on this page is built from the whole current state, so
   * opening the history does not reset the table's search and page, and
   * paging either list does not close the other.
   */
  const hrefWith = (overrides: Record<string, string | undefined>): string => {
    const params = new URLSearchParams();
    const merged: Record<string, string | undefined> = {
      q: query.q || undefined,
      page: query.page > 1 ? String(query.page) : undefined,
      history: showHistory ? "1" : undefined,
      hpage: historyPage > 1 ? String(historyPage) : undefined,
      ...overrides,
    };
    for (const [key, value] of Object.entries(merged)) {
      if (value) params.set(key, value);
    }
    const qs = params.toString();
    return qs ? `${href}?${qs}` : href;
  };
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
          {/* Readable by anyone who may open the client, so it sits outside
              canEdit: seeing who changed a price is not setting one. */}
          <ButtonLink
            href={hrefWith({ history: showHistory ? undefined : "1", hpage: undefined })}
            variant="ghost"
            size="sm"
          >
            <ClockIcon size={14} />
            {showHistory ? "Hide history" : "History"}
          </ButtonLink>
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
                  // A line in a division this person does not work with stays
                  // visible, since the client is theirs, but read-only: the
                  // API refuses changes to it (division access, 7 Dec 2026).
                  canEdit={canEdit && canAccessDivision(session.divisions, row.division)}
                />
              ))}
            </Tbody>
          </Table>
          <Pagination
            page={page}
            pageSize={pageSize}
            total={total}
            hrefForPage={(next) =>
              hrefWith({ page: next > 1 ? String(next) : undefined })
            }
          />
        </div>
      )}

      {/* Its own boundary: an uncached read outside one stops the route
          prerendering. */}
      {showHistory && (
        <Suspense
          fallback={<p className="text-xs text-muted">Loading history…</p>}
        >
          <RangeHistory
            clientId={clientId}
            page={historyPage}
            hrefForPage={(next) =>
              hrefWith({ hpage: next > 1 ? String(next) : undefined })
            }
          />
        </Suspense>
      )}

      {(addStep === "select" || addStep === "review") && (
        <AddProductsDialog
          clientId={clientId}
          clientName={client.name}
          step={addStep}
          query={one(search.pq) ?? ""}
          page={pickerPage}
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

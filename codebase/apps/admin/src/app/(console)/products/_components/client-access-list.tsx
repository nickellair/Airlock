import { Avatar } from "@/components/ui/avatar";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { Eyebrow } from "@/components/ui/eyebrow";
import { Money } from "@/components/ui/money";
import { listClientAccess } from "@/lib/data/products";

/**
 * Who may order this product, and what each of them pays.
 *
 * The spec asks for the price range across clients, which is the quickest way
 * to spot a per-client price that has drifted.
 */
export async function ClientAccessList({ productId }: { productId: string }) {
  const rows = await listClientAccess(productId);

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No client has this product yet."
        hint="Add it to a client's approved range from their Products tab."
      />
    );
  }

  const prices = rows.map((row) => row.clientPriceFils);
  const low = Math.min(...prices);
  const high = Math.max(...prices);

  return (
    <div>
      <Eyebrow>Price range</Eyebrow>
      <p className="mt-1 text-[13px] font-semibold text-ink">
        {low === high ? (
          <Money fils={low} />
        ) : (
          <>
            <Money fils={low} /> – <Money fils={high} />
          </>
        )}
      </p>

      <ul className="mt-4 divide-y divide-border">
        {rows.map((row) => (
          <li
            key={row.clientId}
            className="flex items-center justify-between gap-3 py-2.5"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Avatar name={row.clientName} size="sm" />
              <span className="min-w-0">
                <Link
                  href={`/clients/${row.clientId}/products`}
                  className="block truncate text-[13px] font-semibold text-ink transition-colors hover:text-green"
                >
                  {row.clientName}
                </Link>
                <span className="block text-xs text-muted">{row.clientCode}</span>
              </span>
            </span>
            <Money fils={row.clientPriceFils} className="text-[13px]" />
          </li>
        ))}
      </ul>
    </div>
  );
}

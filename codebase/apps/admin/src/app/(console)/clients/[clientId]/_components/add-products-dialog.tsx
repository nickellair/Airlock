import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/overlay";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/field";
import { Thumb } from "@/components/ui/thumb";
import { formatAed } from "@/lib/format";
import { getProduct, listProducts, parseQuery, productQuerySchema } from "@/lib/data";
import { AddProductsReview } from "./add-products-review";

/**
 * Adding products to a client's range, in the two steps the wiki asks for:
 * pick from the catalogue, then price what you picked.
 *
 * Both steps live in the URL rather than in component state. That is the
 * house pattern for overlays here, and it earns its place twice over: Back
 * works between the steps, a half-made selection survives a reload, and under
 * `cacheComponents` a boolean held in state would come back open on a Back
 * navigation anyway.
 *
 * Step 1 is one GET form with two submit buttons. Searching and reviewing are
 * the same form submitted to different places, which is why ticking three
 * products and then searching for a fourth does not lose the three: they are
 * still fields in the form being submitted. Products already selected but no
 * longer in the result list ride along as hidden inputs for the same reason.
 *
 * No JavaScript is involved in step 1 at all.
 */
const PAGE_HINT = "Showing the first 50 matches. Narrow the search to see more.";

export async function AddProductsDialog({
  clientId,
  clientName,
  step,
  query,
  selected,
  returnHref,
}: {
  clientId: string;
  clientName: string;
  step: "select" | "review";
  query: string;
  selected: string[];
  returnHref: string;
}) {
  if (step === "review") {
    const found = await Promise.all(selected.map((id) => getProduct(id)));
    const products = found.filter((product) => product !== null);
    const back = `${returnHref}?${new URLSearchParams([
      ["add", "select"],
      ...(query ? ([["pq", query]] as [string, string][]) : []),
      ...selected.map((id) => ["id", id] as [string, string]),
    ])}`;

    return (
      <Dialog
        returnHref={returnHref}
        title="Review prices"
        subtitle={`What ${clientName} will pay`}
      >
        {products.length === 0 ? (
          <EmptyState
            title="Nothing left to price."
            hint="Those products are no longer in the catalogue."
          />
        ) : (
          <AddProductsReview
            clientId={clientId}
            products={products}
            backHref={back}
          />
        )}
      </Dialog>
    );
  }

  // `notApprovedFor` is what hides products this client already has. Doing it
  // in SQL rather than here, because a range runs to hundreds and filtering a
  // page against it would be several more round trips.
  const { rows, total } = await listProducts(
    parseQuery(productQuerySchema, {
      q: query,
      notApprovedFor: clientId,
    }),
  );

  const shown = new Set(rows.map((row) => row.id));
  const carried = selected.filter((id) => !shown.has(id));

  return (
    <Dialog
      returnHref={returnHref}
      title="Add products"
      subtitle={`To ${clientName}'s approved range`}
    >
      <form method="get" action={returnHref} className="space-y-3">
        {/* Selected on an earlier search and not in these results. Without
            these the tick would be lost the moment the search changed. */}
        {carried.map((id) => (
          <input key={id} type="hidden" name="id" value={id} />
        ))}

        <div className="flex flex-wrap items-end gap-2">
          <span className="min-w-0 flex-1">
            <Label htmlFor="pq">Search the catalogue</Label>
            <Input
              id="pq"
              name="pq"
              type="search"
              defaultValue={query}
              placeholder="Name or code…"
            />
          </span>
          {/* First submit button in the form, so Enter in the search field
              searches rather than jumping to the review step. */}
          <Button type="submit" name="add" value="select" variant="secondary">
            Search
          </Button>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title="No products match."
            hint={
              total === 0 && query === ""
                ? "This client already has every product in the catalogue."
                : "Try a different name or code."
            }
          />
        ) : (
          <>
            <ul className="max-h-[22rem] space-y-1 overflow-y-auto">
              {rows.map((product) => (
                <li key={product.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-control p-2 hover:bg-sunken">
                    <input
                      type="checkbox"
                      name="id"
                      value={product.id}
                      defaultChecked={selected.includes(product.id)}
                      className="size-4 shrink-0 accent-green"
                    />
                    <Thumb
                      src={product.imageUrl}
                      name={product.name}
                      size={32}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold leading-snug text-ink">
                        {product.name}
                      </span>
                      <span className="block text-xs text-muted">
                        {product.code} · {product.division} ·{" "}
                        {product.category}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-muted">
                      {formatAed(product.basePriceFils)}
                    </span>
                  </label>
                </li>
              ))}
            </ul>

            {total > rows.length && (
              <p className="text-xs text-muted">{PAGE_HINT}</p>
            )}
          </>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
          <Button type="submit" name="add" value="review" variant="primary">
            Review prices
          </Button>
          <p className="text-xs text-muted">
            {selected.length === 0
              ? "Tick the products to add."
              : `${selected.length} selected.`}
          </p>
        </div>
      </form>
    </Dialog>
  );
}

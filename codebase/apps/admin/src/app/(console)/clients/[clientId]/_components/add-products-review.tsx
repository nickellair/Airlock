"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { ProductRow } from "@/lib/data";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { FormStatus } from "@/components/ui/form-status";
import { Thumb } from "@/components/ui/thumb";
import { formatAed } from "@/lib/format";
import { IDLE } from "@/lib/forms";
import { addApprovedProductsAction } from "../actions";

/**
 * Step 2 of adding to a range: what each product will cost this client.
 *
 * Every price starts at the product's base price, so the common case is read
 * and confirm rather than type. The base price stays on screen beside the
 * input, because "is this the usual price or a special one" is the question
 * being answered and it cannot be answered by a number on its own.
 *
 * MOQ is left blank rather than defaulted. A blank means the product has no
 * per-client minimum, which is true of most of them, and guessing a number
 * here would quietly impose one.
 */
function AddButton({ count }: { count: number }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="sm" disabled={pending}>
      {pending
        ? "Adding…"
        : `Add ${count} ${count === 1 ? "product" : "products"}`}
    </Button>
  );
}

export function AddProductsReview({
  clientId,
  products,
  backHref,
}: {
  clientId: string;
  products: ProductRow[];
  backHref: string;
}) {
  const [state, formAction] = useActionState(addApprovedProductsAction, IDLE);
  const errors = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="clientId" value={clientId} />

      <ul className="space-y-2">
        {products.map((product) => {
          const priceError = errors?.[`price_${product.id}`]?.at(0);
          const moqError = errors?.[`moq_${product.id}`]?.at(0);

          return (
            <li
              key={product.id}
              className="flex flex-wrap items-end gap-3 rounded-control border border-border p-3"
            >
              <input type="hidden" name="id" value={product.id} />

              <span className="flex min-w-0 flex-1 items-center gap-3">
                <Thumb src={product.imageUrl} name={product.name} size={34} />
                <span className="min-w-0">
                  <span className="block font-semibold leading-snug text-ink">
                    {product.name}
                  </span>
                  <span className="block text-xs text-muted">
                    {product.code}
                    {product.packing ? ` · ${product.packing}` : ""} ·{" "}
                    {product.unit} · base {formatAed(product.basePriceFils)}
                  </span>
                </span>
              </span>

              <span className="w-28">
                <Label htmlFor={`price-${product.id}`} className="sr-only">
                  Client price for {product.name}
                </Label>
                <Input
                  id={`price-${product.id}`}
                  name={`price_${product.id}`}
                  defaultValue={(product.basePriceFils / 100).toFixed(2)}
                  inputMode="decimal"
                  aria-invalid={priceError ? true : undefined}
                  className="py-1.5 text-right text-[13px]"
                />
              </span>

              <span className="w-20">
                <Label htmlFor={`moq-${product.id}`} className="sr-only">
                  Minimum order quantity for {product.name}
                </Label>
                <Input
                  id={`moq-${product.id}`}
                  name={`moq_${product.id}`}
                  inputMode="numeric"
                  placeholder="MOQ"
                  aria-invalid={moqError ? true : undefined}
                  className="py-1.5 text-right text-[13px]"
                />
              </span>

              {(priceError ?? moqError) && (
                <p className="w-full text-xs text-danger" role="alert">
                  {priceError ?? moqError}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center gap-3">
        <AddButton count={products.length} />
        <ButtonLink href={backHref} variant="ghost" size="sm">
          Back to the catalogue
        </ButtonLink>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

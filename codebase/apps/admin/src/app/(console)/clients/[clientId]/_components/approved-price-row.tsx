"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { Td, Tr } from "@/components/ui/table";
import { Thumb } from "@/components/ui/thumb";
import { TrashIcon } from "@/components/icons";
import { formatAed } from "@/lib/format";
import { IDLE } from "@/lib/forms";
import type { ApprovedProductRow } from "@/lib/data";
import { removeApprovedAction, setApprovedPriceAction } from "../actions";

/**
 * One row of the approved range, with its price and MOQ editable in place.
 *
 * This is the one table that does not use DataTable: every row carries two
 * inputs and its own form, so a column config would be fighting it. The raw
 * table primitives are the escape hatch for exactly this case.
 */
function SaveButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="secondary" size="sm" disabled={pending}>
      {pending ? "…" : "Save"}
    </Button>
  );
}

export function ApprovedPriceRow({
  clientId,
  row,
  canEdit,
}: {
  clientId: string;
  row: ApprovedProductRow;
  canEdit: boolean;
}) {
  const [state, formAction] = useActionState(setApprovedPriceAction, IDLE);
  const priceError =
    state.status === "error" ? state.fieldErrors?.price?.at(0) : undefined;

  return (
    <Tr>
      <Td>
        <span className="flex items-center gap-3">
          <Thumb src={row.imageUrl} name={row.name} size={34} />
          <span>
            <span className="block font-semibold leading-snug text-ink">
              {row.name}
            </span>
            <span className="block text-xs text-muted">
              {row.code}
              {row.packing ? ` · ${row.packing}` : ""} · {row.unit}
            </span>
          </span>
        </span>
      </Td>

      <Td align="right">
        <span className="text-xs text-muted">
          {formatAed(row.basePriceFils)}
        </span>
      </Td>

      <Td>
        {canEdit ? (
          <form action={formAction} className="flex items-end justify-end gap-2">
            <input type="hidden" name="clientId" value={clientId} />
            <input type="hidden" name="productId" value={row.productId} />

            <span className="w-28">
              <Label htmlFor={`price-${row.productId}`} className="sr-only">
                Client price for {row.name}
              </Label>
              <Input
                id={`price-${row.productId}`}
                name="price"
                defaultValue={(row.clientPriceFils / 100).toFixed(2)}
                inputMode="decimal"
                aria-invalid={priceError ? true : undefined}
                className="py-1.5 text-right text-[13px]"
              />
            </span>

            <span className="w-20">
              <Label htmlFor={`moq-${row.productId}`} className="sr-only">
                Minimum order quantity for {row.name}
              </Label>
              <Input
                id={`moq-${row.productId}`}
                name="moq"
                defaultValue={row.moq ?? ""}
                inputMode="numeric"
                placeholder="MOQ"
                className="py-1.5 text-right text-[13px]"
              />
            </span>

            <SaveButton />
          </form>
        ) : (
          <span className="block text-right text-[13px] font-semibold text-ink">
            {formatAed(row.clientPriceFils)}
          </span>
        )}
        {priceError && (
          <p role="alert" className="mt-1 text-right text-xs text-danger">
            {priceError}
          </p>
        )}
        {state.status === "success" && (
          <p role="status" className="mt-1 text-right text-xs text-ok">
            {state.message}
          </p>
        )}
      </Td>

      <Td align="right">
        {row.isCustomPrice ? (
          <Badge tone="gold">Custom</Badge>
        ) : (
          <Badge tone="neutral">Base</Badge>
        )}
      </Td>

      <Td align="right">
        {canEdit && (
          <form action={removeApprovedAction}>
            <input type="hidden" name="clientId" value={clientId} />
            <input type="hidden" name="productId" value={row.productId} />
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              aria-label={`Remove ${row.name} from this client's range`}
            >
              <TrashIcon size={14} />
            </Button>
          </form>
        )}
      </Td>
    </Tr>
  );
}

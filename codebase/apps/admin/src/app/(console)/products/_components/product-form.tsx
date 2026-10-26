"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { Division } from "@app/contracts";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { FormStatus } from "@/components/ui/form-status";
import { IDLE } from "@/lib/forms";
import { saveProductAction } from "../actions";

/**
 * Product details.
 *
 * The price field takes plain text and the Server Action parses it, so "172",
 * "172.00" and "AED 172" all work — Acme's own sheets contain all three.
 *
 * There is no Remove button: products are switched to Inactive, because past
 * orders keep their own copy and clients should simply stop seeing it.
 */
function SaveButton({ isNew }: { isNew: boolean }) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant={isNew ? "gold" : "primary"} disabled={pending}>
      {pending ? "Saving…" : isNew ? "Add product" : "Save changes"}
    </Button>
  );
}

export function ProductForm({
  productId,
  defaults,
  categories,
  divisions,
}: {
  /** "new" when adding. */
  productId: string;
  defaults: {
    code: string;
    name: string;
    division: Division;
    category: string;
    packing: string;
    unit: string;
    basePriceAed: string;
    status: "active" | "inactive";
  };
  categories: readonly string[];
  /** Every division in use, for the combobox. A new name creates a new one. */
  divisions: readonly string[];
}) {
  const [state, formAction] = useActionState(saveProductAction, IDLE);
  const errors = state.status === "error" ? state.fieldErrors : undefined;
  const isNew = productId === "new";

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="productId" value={productId} />

      <TextField
        label="Name"
        name="name"
        defaultValue={defaults.name}
        error={errors?.name?.at(0)}
        required
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Product code"
          name="code"
          defaultValue={defaults.code}
          placeholder="PC-BRB"
          hint="Unique. Imports match on this."
          error={errors?.code?.at(0)}
          required
        />
        {/* A combobox, not a select: the list is whatever divisions exist,
            and typing a name that is not in it is how a new one is added. The
            same shape as Category below, which has always worked this way. */}
        <TextField
          label="Division"
          name="division"
          defaultValue={defaults.division}
          list="product-divisions"
          hint="Pick one, or type a new one to add it."
          error={errors?.division?.at(0)}
          required
        />
      </div>
      <datalist id="product-divisions">
        {divisions.map((division) => (
          <option key={division} value={division} />
        ))}
      </datalist>

      <TextField
        label="Category"
        name="category"
        defaultValue={defaults.category}
        list="product-categories"
        error={errors?.category?.at(0)}
        required
      />
      <datalist id="product-categories">
        {categories.map((category) => (
          <option key={category} value={category} />
        ))}
      </datalist>

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Packing"
          name="packing"
          defaultValue={defaults.packing}
          placeholder="10 x 1kg / carton"
        />
        <TextField
          label="Unit"
          name="unit"
          defaultValue={defaults.unit}
          placeholder="carton"
          hint="What a client orders in."
          error={errors?.unit?.at(0)}
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Base price (AED)"
          name="basePrice"
          defaultValue={defaults.basePriceAed}
          inputMode="decimal"
          placeholder="172.00"
          error={errors?.basePriceFils?.at(0)}
          required
        />
        <SelectField
          label="Status"
          name="status"
          defaultValue={defaults.status}
          hint="Inactive hides it from clients but keeps it."
        >
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </SelectField>
      </div>

      <div className="flex items-center gap-3 pt-1">
        <SaveButton isNew={isNew} />
        <FormStatus state={state} />
      </div>
    </form>
  );
}

"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { divisionSchema, productCodeSchema } from "@app/contracts";
import { requireSession } from "@/lib/auth/session";
import { parseAedToFils } from "@/lib/format";
import { addProduct, updateProduct } from "@/lib/data/products.mutations";
import { actionError, actionSuccess, type ActionState } from "@/lib/forms";

/**
 * Prices arrive as text a person typed, so they are parsed here — the one
 * inbound conversion point. Everything downstream is integer fils.
 */
const priceField = z
  .string()
  .transform((value) => parseAedToFils(value))
  .refine((fils): fils is number => fils !== null, {
    message: "Enter a price like 172.00",
  });

const productSchema = z.object({
  code: productCodeSchema,
  name: z.string().trim().min(1, "Name is required"),
  division: divisionSchema,
  category: z.string().trim().min(1, "Category is required"),
  packing: z.string().trim().default(""),
  unit: z.string().trim().min(1, "Unit is required"),
  basePriceFils: priceField,
  status: z.enum(["active", "inactive"]),
});

function fieldErrors(error: z.ZodError): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path.at(0) ?? "form");
    errors[key] = [...(errors[key] ?? []), issue.message];
  }
  return errors;
}

function readForm(formData: FormData) {
  return productSchema.safeParse({
    code: String(formData.get("code") ?? "").trim().toUpperCase(),
    name: formData.get("name"),
    division: formData.get("division"),
    category: formData.get("category"),
    packing: formData.get("packing"),
    unit: formData.get("unit"),
    basePriceFils: String(formData.get("basePrice") ?? ""),
    status: formData.get("status") === "inactive" ? "inactive" : "active",
  });
}

export async function saveProductAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  if (!session.permissions.includes("manageProducts")) {
    return actionError("You do not have permission to manage products.");
  }

  const parsed = readForm(formData);
  if (!parsed.success) {
    return actionError("Check the highlighted fields.", fieldErrors(parsed.error));
  }

  const productId = String(formData.get("productId") ?? "");
  const isNew = productId === "" || productId === "new";

  const result = isNew
    ? await addProduct(parsed.data)
    : await updateProduct(productId, parsed.data);

  if (!result.ok) {
    return actionError(
      result.reason === "code-taken"
        ? "Another product already uses that code."
        : "That product no longer exists.",
    );
  }

  revalidatePath("/products");
  revalidatePath("/", "layout");

  if (isNew) {
    redirect(`/products?product=${result.id}`);
  }

  return actionSuccess("Saved");
}

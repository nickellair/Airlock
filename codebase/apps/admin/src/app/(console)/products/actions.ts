"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  divisionSchema,
  photoCropSchema,
  productCodeSchema,
  type PhotoCrop,
  type ProductPhotoCropResult,
  type ProductPhotoResult,
  type ProductPhotoSource,
} from "@app/contracts";
import { ApiError } from "@/lib/api/client";
import { can, requireSession } from "@/lib/auth/session";
import { parseAedToFils } from "@/lib/format";
import { addProduct, updateProduct } from "@/lib/data/products.mutations";
import {
  applyProductPhoto,
  cropProductPhoto,
  uploadProductPhotoSource,
} from "@/lib/data/transfer.mutations";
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

/* --- the product's photo -------------------------------------------------
 * Three steps, mirroring the API: take the file, cut the square, keep it.
 * Only the last one writes to the product, so closing the window at any
 * earlier point leaves the catalogue exactly as it was.
 *
 * These are called directly rather than through `useActionState`, because the
 * crop is a drag rather than a submit — a form round trip per pixel would be
 * absurd, and the editor needs the reply in hand to draw the next step.
 */

/** A failure the user can act on, or a rethrow. See importAction. */
function photoProblem(error: unknown): { error: string } {
  if (error instanceof ApiError && error.status < 500) {
    return { error: error.message };
  }
  throw error;
}

async function mayManageProducts(): Promise<boolean> {
  return can(await requireSession(), "manageProducts");
}

export async function uploadProductPhotoAction(
  productId: string,
  formData: FormData,
): Promise<ProductPhotoSource | { error: string }> {
  if (!(await mayManageProducts())) {
    return { error: "You do not have permission to change product photos." };
  }

  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a photo to upload." };
  }

  try {
    return await uploadProductPhotoSource(productId, file);
  } catch (error) {
    return photoProblem(error);
  }
}

export async function cropProductPhotoAction(
  productId: string,
  token: string,
  crop: PhotoCrop,
): Promise<ProductPhotoCropResult | { error: string }> {
  if (!(await mayManageProducts())) {
    return { error: "You do not have permission to change product photos." };
  }

  try {
    return await cropProductPhoto(productId, token, photoCropSchema.parse(crop));
  } catch (error) {
    return photoProblem(error);
  }
}

export async function applyProductPhotoAction(
  productId: string,
  token: string,
  crop: PhotoCrop,
): Promise<ProductPhotoResult | { error: string }> {
  if (!(await mayManageProducts())) {
    return { error: "You do not have permission to change product photos." };
  }

  try {
    const result = await applyProductPhoto(
      productId,
      token,
      photoCropSchema.parse(crop),
    );
    // The catalogue list and the panel behind the window both show the photo.
    revalidatePath("/products");
    return result;
  } catch (error) {
    return photoProblem(error);
  }
}

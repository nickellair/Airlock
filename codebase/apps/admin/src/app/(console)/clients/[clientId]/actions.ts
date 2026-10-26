"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { clientCodeSchema } from "@app/contracts";
import { canManageAddresses, requireSession } from "@/lib/auth/session";
import { parseAedToFils } from "@/lib/format";
import {
  addAddress,
  removeAddress,
  removeApprovedProduct,
  setApprovedPrice,
  updateClient,
} from "@/lib/data/clients.mutations";
import { actionError, actionSuccess, type ActionState } from "@/lib/forms";

function fieldErrors(error: z.ZodError): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path.at(0) ?? "form");
    errors[key] = [...(errors[key] ?? []), issue.message];
  }
  return errors;
}

const detailsSchema = z.object({
  clientId: z.string().min(1),
  code: clientCodeSchema,
  name: z.string().trim().min(1, "Company name is required"),
  contactName: z.string().trim().default(""),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().default(""),
  paymentTerms: z.string().trim().default(""),
  accountManagerId: z.string().trim().optional(),
});

export async function saveClientAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  if (!session.permissions.includes("manageClients")) {
    return actionError("You do not have permission to manage clients.");
  }

  const parsed = detailsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return actionError("Check the highlighted fields.", fieldErrors(parsed.error));
  }

  const { clientId, ...details } = parsed.data;
  const result = await updateClient(clientId, details);

  if (!result.ok) {
    return actionError(
      result.reason === "code-taken"
        ? "Another client already uses that client code."
        : "That client no longer exists.",
    );
  }

  revalidatePath(`/clients/${clientId}`);
  return actionSuccess("Saved");
}

const addressSchema = z.object({
  clientId: z.string().min(1),
  label: z.string().trim().min(1, "Label is required"),
  line: z.string().trim().min(1, "Address line is required"),
  area: z.string().trim().default(""),
  siteContact: z.string().trim().default(""),
  phone: z.string().trim().default(""),
});

/**
 * Decision D3: only an Administrator may add, edit or remove an address.
 * Checked here as well as hidden in the UI.
 */
export async function addAddressAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  if (!canManageAddresses(session)) {
    return actionError("Only an administrator can change delivery addresses.");
  }

  const parsed = addressSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return actionError("Check the highlighted fields.", fieldErrors(parsed.error));
  }

  const { clientId, ...address } = parsed.data;
  const result = await addAddress(clientId, address);

  if (!result.ok) return actionError("That client no longer exists.");

  revalidatePath(`/clients/${clientId}/addresses`);
  return actionSuccess("Address added");
}

export async function removeAddressAction(formData: FormData): Promise<void> {
  const session = await requireSession();
  if (!canManageAddresses(session)) return;

  const clientId = String(formData.get("clientId") ?? "");
  const addressId = String(formData.get("addressId") ?? "");

  await removeAddress(clientId, addressId);
  revalidatePath(`/clients/${clientId}/addresses`);
}

const priceSchema = z.object({
  clientId: z.string().min(1),
  productId: z.string().min(1),
  price: z.string(),
  moq: z.string().optional(),
});

/**
 * Change one client's price or MOQ for one product.
 *
 * Prices are fixed for the client — only Acme changes them — and changing one
 * never alters a past order, because an order keeps its own copy.
 */
export async function setApprovedPriceAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  if (!session.permissions.includes("managePricing")) {
    return actionError("You do not have permission to manage pricing.");
  }

  const parsed = priceSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return actionError("Check the price.");
  }

  const clientPriceFils = parseAedToFils(parsed.data.price);
  if (clientPriceFils === null) {
    return actionError("Enter a price like 172.00", {
      price: ["Enter a price like 172.00"],
    });
  }

  const moqRaw = (parsed.data.moq ?? "").trim();
  const moq = moqRaw === "" ? undefined : Number.parseInt(moqRaw, 10);
  if (moq !== undefined && (!Number.isInteger(moq) || moq < 1)) {
    return actionError("MOQ must be a whole number of units.", {
      moq: ["Whole units only"],
    });
  }

  const result = await setApprovedPrice(
    parsed.data.clientId,
    parsed.data.productId,
    { clientPriceFils, moq },
  );

  if (!result.ok) {
    return actionError("That product is no longer in this client's range.");
  }

  revalidatePath(`/clients/${parsed.data.clientId}/products`);
  return actionSuccess("Saved");
}

export async function removeApprovedAction(formData: FormData): Promise<void> {
  const session = await requireSession();
  if (!session.permissions.includes("managePricing")) return;

  const clientId = String(formData.get("clientId") ?? "");
  const productId = String(formData.get("productId") ?? "");

  await removeApprovedProduct(clientId, productId);
  revalidatePath(`/clients/${clientId}/products`);
}

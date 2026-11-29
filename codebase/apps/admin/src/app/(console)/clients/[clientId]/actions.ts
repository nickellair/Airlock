"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { clientCodeSchema } from "@app/contracts";
import {
  can,
  canManageAddresses,
  canSetCreditLimits,
  requireSession,
} from "@/lib/auth/session";
import { parseAedToFils } from "@/lib/format";
import {
  addAddress,
  addApprovedProducts,
  removeAddress,
  updateAddress,
  removeApprovedProduct,
  setApprovedPrice,
  setClientCreditLimit,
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

/**
 * Set or clear a client's credit limit. Administrator only (decision log,
 * 27 Nov 2026 D7), checked here as well as hidden in the UI, and again by
 * the API. "Clear" arrives as its own button, so an empty box is a mistake
 * to point out rather than a quiet way to remove the limit.
 */
export async function setCreditLimitAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  if (!canSetCreditLimits(session)) {
    return actionError("Only an Administrator can set a credit limit.");
  }

  const clientId = String(formData.get("clientId") ?? "");
  if (!clientId) return actionError("That client no longer exists.");

  let creditLimitFils: number | null;

  if (formData.get("intent") === "clear") {
    creditLimitFils = null;
  } else {
    const parsed = parseAedToFils(String(formData.get("creditLimit") ?? ""));
    if (parsed === null) {
      return actionError("Check the highlighted fields.", {
        creditLimit: ["Enter an amount in AED, e.g. 25000"],
      });
    }
    creditLimitFils = parsed;
  }

  const result = await setClientCreditLimit(clientId, creditLimitFils);
  if (!result.ok) return actionError("That client no longer exists.");

  revalidatePath(`/clients/${clientId}`);
  return actionSuccess(creditLimitFils === null ? "Credit limit cleared" : "Saved");
}

const addressSchema = z.object({
  clientId: z.string().min(1),
  label: z.string().trim().min(1, "Label is required"),
  /** Acme's ship-to code. Blank for most addresses, and that is not an error. */
  code: z.string().trim().default(""),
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

const addressEditSchema = addressSchema.extend({
  addressId: z.string().min(1),
});

/**
 * Correct an address. Administrator only, like adding and removing one.
 *
 * On success it redirects rather than reporting "Saved", because the edit
 * form lives behind `?edit=<id>`: leaving the parameter in place would leave
 * the form open over a card that already shows the new values. The updated
 * card is the confirmation.
 */
export async function updateAddressAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  if (!canManageAddresses(session)) {
    return actionError("Only an administrator can change delivery addresses.");
  }

  const parsed = addressEditSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return actionError("Check the highlighted fields.", fieldErrors(parsed.error));
  }

  const { clientId, addressId, ...address } = parsed.data;
  const result = await updateAddress(clientId, addressId, address);

  if (!result.ok) {
    // The API answers a label clash with a sentence naming the label, but the
    // reason is all that survives the result type, so the message is rebuilt
    // here and attached to the field that caused it.
    const taken = `Another address here already uses the label "${address.label}".`;
    return result.reason === "code-taken"
      ? actionError(taken, { label: [taken] })
      : actionError("That address no longer exists.");
  }

  revalidatePath(`/clients/${clientId}/addresses`);
  redirect(`/clients/${clientId}/addresses`);
}

export async function removeAddressAction(formData: FormData): Promise<void> {
  const session = await requireSession();
  if (!canManageAddresses(session)) return;

  const clientId = String(formData.get("clientId") ?? "");
  const addressId = String(formData.get("addressId") ?? "");

  await removeAddress(clientId, addressId);
  revalidatePath(`/clients/${clientId}/addresses`);
}

/**
 * Add the reviewed products to the range.
 *
 * The prices arrive as `price_<productId>` rather than as a repeated `price`
 * field, because a repeated field only lines up with its product by position
 * and a browser is free to reorder nothing while a person is free to submit
 * anything. Keying by id means a mismatch is impossible rather than unlikely.
 */
export async function addApprovedProductsAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  if (!can(session, "managePricing")) {
    return actionError("Only someone who can set prices may add products.");
  }

  const clientId = String(formData.get("clientId") ?? "");
  const productIds = formData.getAll("id").map(String).filter(Boolean);

  if (!clientId || productIds.length === 0) {
    return actionError("Choose at least one product.");
  }

  const items: { productId: string; clientPriceFils: number; moq?: number }[] =
    [];
  const errors: Record<string, string[]> = {};

  for (const productId of productIds) {
    const fils = parseAedToFils(
      String(formData.get(`price_${productId}`) ?? ""),
    );

    if (fils === null) {
      errors[`price_${productId}`] = ["Enter a price, for example 12.50"];
      continue;
    }

    const rawMoq = String(formData.get(`moq_${productId}`) ?? "").trim();
    const moq = rawMoq === "" ? undefined : Number(rawMoq);

    if (moq !== undefined && (!Number.isInteger(moq) || moq < 1)) {
      errors[`moq_${productId}`] = ["A minimum order is a whole number, or blank"];
      continue;
    }

    items.push({
      productId,
      clientPriceFils: fils,
      ...(moq === undefined ? {} : { moq }),
    });
  }

  if (Object.keys(errors).length > 0) {
    return actionError("Check the highlighted rows.", errors);
  }

  const result = await addApprovedProducts(clientId, items);

  if (!result.ok) {
    return result.reason === "unavailable"
      ? actionError("One of those products is archived and cannot be approved.")
      : actionError("That client no longer exists.");
  }

  revalidatePath(`/clients/${clientId}/products`);
  // The count rides back in the URL so the page can say what happened. The
  // dialog has closed by then, so there is nowhere else to say it.
  redirect(
    `/clients/${clientId}/products?added=${result.added}&of=${items.length}`,
  );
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

import type { Address } from "@app/contracts";
import { ApiError, api } from "@/lib/api/client";
import { asResult } from "@/lib/api/result";

/** Client, branch and pricing writes. */
export type ClientResult =
  | { ok: true; id: string }
  | { ok: false; reason: "not-found" | "code-taken" | "email-taken" };

export interface ClientDetailsInput {
  code: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  paymentTerms: string;
  accountManagerId?: string;
}

/**
 * The API answers a duplicate code and a duplicate email with the same 409,
 * and names the column in the message. Both map to `code-taken` unless the
 * message says otherwise, so the form marks the field the person actually
 * needs to change.
 */
const TAKEN = { 404: "not-found", 409: "code-taken" } as const;

export async function addClient(
  input: ClientDetailsInput & { addresses: Omit<Address, "id">[] },
): Promise<ClientResult> {
  const result = await asResult(
    api.post<{ id: string }>("/clients", input),
    TAKEN,
  );

  return result;
}

export async function updateClient(
  clientId: string,
  input: ClientDetailsInput,
): Promise<ClientResult> {
  return asResult(
    api.patch<{ id: string }>(`/clients/${clientId}`, input),
    TAKEN,
    clientId,
  );
}

/** Set or clear the credit limit. Administrator only; the API checks too. */
export async function setClientCreditLimit(
  clientId: string,
  creditLimitFils: number | null,
): Promise<ClientResult> {
  return asResult(
    api.patch<{ id: string }>(`/clients/${clientId}/credit-limit`, { creditLimitFils }),
    { 404: "not-found" },
    clientId,
  );
}

export async function setClientStatus(
  clientId: string,
  status: "active" | "inactive",
): Promise<ClientResult> {
  return asResult(
    api.patch<{ id: string }>(`/clients/${clientId}/status`, { status }),
    { 404: "not-found" },
    clientId,
  );
}

// --- addresses -------------------------------------------------------------
// Decision D3: only an Administrator may change these. The API enforces it as
// well as the Server Action, so a stale page cannot get past it.

export async function addAddress(
  clientId: string,
  input: Omit<Address, "id">,
): Promise<ClientResult> {
  return asResult(
    api.post<{ id: string }>(`/clients/${clientId}/addresses`, input),
    { 404: "not-found", 409: "code-taken" },
    clientId,
  );
}

/**
 * Correct one. A full replace rather than a patch, because that is what the
 * API takes: the form submits all five fields, prefilled.
 */
export async function updateAddress(
  clientId: string,
  addressId: string,
  input: Omit<Address, "id">,
): Promise<ClientResult> {
  return asResult(
    api.patch<{ id: string }>(
      `/clients/${clientId}/addresses/${addressId}`,
      input,
    ),
    { 404: "not-found", 409: "code-taken" },
    clientId,
  );
}

export async function removeAddress(
  clientId: string,
  addressId: string,
): Promise<ClientResult> {
  return asResult(
    api.delete<{ id: string }>(`/clients/${clientId}/addresses/${addressId}`),
    { 404: "not-found" },
    clientId,
  );
}

// --- approved range --------------------------------------------------------

/** The per-client price. Fixed for the client; only Acme changes it. */
export async function setApprovedPrice(
  clientId: string,
  productId: string,
  input: { clientPriceFils: number; moq?: number },
): Promise<ClientResult> {
  return asResult(
    api.patch<{ id: string }>(`/clients/${clientId}/products/${productId}`, {
      clientPriceFils: input.clientPriceFils,
      ...(input.moq === undefined ? {} : { moq: input.moq }),
    }),
    { 404: "not-found" },
    clientId,
  );
}

/** Add products to a client's range, skipping any they already have. */
/**
 * Not `asResult`, which keeps only an id.
 *
 * The API answers with how many rows it actually wrote, and that number is
 * worth reading: it writes with `skipDuplicates`, so a product somebody
 * approved in another tab a moment ago is skipped in silence. Reporting
 * "3 added" when one of them was already there would be a small lie told
 * every time it happens.
 */
export type AddApprovedResult =
  | { ok: true; added: number }
  | { ok: false; reason: "not-found" | "unavailable" };

export async function addApprovedProducts(
  clientId: string,
  items: { productId: string; clientPriceFils: number; moq?: number }[],
): Promise<AddApprovedResult> {
  try {
    const { added } = await api.post<{ added: number }>(
      `/clients/${clientId}/products`,
      { items },
    );
    return { ok: true, added };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 404) return { ok: false, reason: "not-found" };
      // The service answers an archived or unknown product with a 409.
      if (error.status === 409) return { ok: false, reason: "unavailable" };
    }
    throw error;
  }
}

export async function removeApprovedProduct(
  clientId: string,
  productId: string,
): Promise<ClientResult> {
  return asResult(
    api.delete<{ id: string }>(`/clients/${clientId}/products/${productId}`),
    { 404: "not-found" },
    clientId,
  );
}

import type { Address, Client } from "@app/contracts";
import { db } from "./mock/db";

/** Writes against the mock client records. See mock/db.ts on persistence. */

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

function codeTaken(code: string, exceptId?: string) {
  return db.clients.some(
    (client) =>
      client.id !== exceptId &&
      client.code.toLowerCase() === code.toLowerCase(),
  );
}

export async function addClient(
  input: ClientDetailsInput & { addresses: Omit<Address, "id">[] },
): Promise<ClientResult> {
  if (codeTaken(input.code)) return { ok: false, reason: "code-taken" };

  const emailTaken = db.clients.some(
    (client) => client.email.toLowerCase() === input.email.toLowerCase(),
  );
  if (emailTaken) return { ok: false, reason: "email-taken" };

  // The client code is the identifier Acme already uses, and imports match on
  // it, so it is the id too. No array-length counters — those repeat an id
  // once anything has been removed.
  const id = input.code;

  const client: Client = {
    id,
    code: input.code,
    name: input.name,
    contactName: input.contactName,
    email: input.email,
    phone: input.phone,
    paymentTerms: input.paymentTerms,
    accountManagerId: input.accountManagerId,
    status: "active",
    addresses: input.addresses.map((address, index) => ({
      ...address,
      id: `${input.code}-A${String(index + 1).padStart(2, "0")}`,
    })),
  };

  db.clients.push(client);
  return { ok: true, id };
}

export async function updateClient(
  clientId: string,
  input: ClientDetailsInput,
): Promise<ClientResult> {
  const client = db.clients.find((candidate) => candidate.id === clientId);
  if (!client) return { ok: false, reason: "not-found" };
  if (codeTaken(input.code, clientId)) return { ok: false, reason: "code-taken" };

  Object.assign(client, input);
  return { ok: true, id: client.id };
}

export async function setClientStatus(
  clientId: string,
  status: "active" | "inactive",
): Promise<ClientResult> {
  const client = db.clients.find((candidate) => candidate.id === clientId);
  if (!client) return { ok: false, reason: "not-found" };

  client.status = status;
  return { ok: true, id: client.id };
}

// --- addresses -------------------------------------------------------------
// Decision D3: only an Administrator may change these. The permission check
// lives in the Server Action; these functions assume it has passed.

export async function addAddress(
  clientId: string,
  input: Omit<Address, "id">,
): Promise<ClientResult> {
  const client = db.clients.find((candidate) => candidate.id === clientId);
  if (!client) return { ok: false, reason: "not-found" };

  const highest = client.addresses.reduce((max, address) => {
    const digits = Number.parseInt(address.id.split("-A").at(-1) ?? "0", 10);
    return Number.isFinite(digits) ? Math.max(max, digits) : max;
  }, 0);

  client.addresses.push({
    ...input,
    id: `${client.code}-A${String(highest + 1).padStart(2, "0")}`,
  });

  return { ok: true, id: client.id };
}

export async function removeAddress(
  clientId: string,
  addressId: string,
): Promise<ClientResult> {
  const client = db.clients.find((candidate) => candidate.id === clientId);
  if (!client) return { ok: false, reason: "not-found" };

  client.addresses = client.addresses.filter(
    (address) => address.id !== addressId,
  );

  return { ok: true, id: client.id };
}

// --- approved range --------------------------------------------------------

/** The per-client price. Fixed for the client; only Acme changes it. */
export async function setApprovedPrice(
  clientId: string,
  productId: string,
  input: { clientPriceFils: number; moq?: number },
): Promise<ClientResult> {
  const item = db.approved.find(
    (candidate) =>
      candidate.clientId === clientId && candidate.productId === productId,
  );
  if (!item) return { ok: false, reason: "not-found" };

  item.clientPriceFils = input.clientPriceFils;
  item.moq = input.moq;

  return { ok: true, id: clientId };
}

/** Add products to a client's range, skipping any they already have. */
export async function addApprovedProducts(
  clientId: string,
  items: { productId: string; clientPriceFils: number; moq?: number }[],
): Promise<ClientResult> {
  const client = db.clients.find((candidate) => candidate.id === clientId);
  if (!client) return { ok: false, reason: "not-found" };

  for (const item of items) {
    const already = db.approved.some(
      (candidate) =>
        candidate.clientId === clientId &&
        candidate.productId === item.productId,
    );
    if (already) continue;

    db.approved.push({ clientId, ...item });
  }

  return { ok: true, id: clientId };
}

export async function removeApprovedProduct(
  clientId: string,
  productId: string,
): Promise<ClientResult> {
  db.approved = db.approved.filter(
    (candidate) =>
      !(candidate.clientId === clientId && candidate.productId === productId),
  );

  return { ok: true, id: clientId };
}

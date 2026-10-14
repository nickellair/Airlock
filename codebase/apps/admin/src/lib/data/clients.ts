import type { Address, Client } from "@app/contracts";
import { db } from "./mock/db";
import { matches, paginate, type ApprovedQuery, type ClientQuery } from "./queries";
import type {
  ApprovedProductRow,
  ClientSummary,
  Page,
} from "./view-models";

/** Reads for clients, their branches and their approved ranges. */

function toSummary(client: Client): ClientSummary {
  return {
    id: client.id,
    code: client.code,
    name: client.name,
    contactName: client.contactName,
    email: client.email,
    status: client.status,
    approvedCount: db.approved.filter((item) => item.clientId === client.id)
      .length,
    addressCount: client.addresses.length,
  };
}

export async function listClients(
  query: ClientQuery,
): Promise<Page<ClientSummary>> {
  const filtered = db.clients
    .filter((client) => !query.status || client.status === query.status)
    .filter((client) => matches(query.q, client.name, client.code, client.email))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(toSummary);

  return paginate(filtered, query.page);
}

/**
 * Reads return copies, never live references into the mock store.
 *
 * Without this a caller holds the very object the mutations write to, so a
 * snapshot taken before an edit silently changes underneath them — and worse,
 * a component could mutate application data by accident. A real API hands back
 * fresh JSON on every call, so copying here also keeps the mock honest about
 * what the seam will behave like.
 */
export async function getClient(clientId: string): Promise<Client | null> {
  const client = db.clients.find((candidate) => candidate.id === clientId);
  return client ? structuredClone(client) : null;
}

export async function listAddresses(clientId: string): Promise<Address[]> {
  const client = await getClient(clientId);
  return client?.addresses ?? [];
}

/**
 * A client's approved range: the most important table in the admin panel.
 * Flags a price as custom when it differs from the product's base price.
 */
export async function listApprovedProducts(
  clientId: string,
  query: ApprovedQuery,
): Promise<Page<ApprovedProductRow>> {
  const rows = db.approved
    .filter((item) => item.clientId === clientId)
    .flatMap((item): ApprovedProductRow[] => {
      const product = db.products.find(
        (candidate) => candidate.id === item.productId,
      );
      if (!product) return [];
      if (!matches(query.q, product.name, product.code)) return [];

      return [
        {
          productId: product.id,
          code: product.code,
          name: product.name,
          packing: product.packing,
          unit: product.unit,
          imageUrl: product.imageUrl,
          basePriceFils: product.basePriceFils,
          clientPriceFils: item.clientPriceFils,
          moq: item.moq ?? product.moq,
          isCustomPrice: item.clientPriceFils !== product.basePriceFils,
        },
      ];
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return paginate(rows, query.page);
}

export async function countActiveClients(): Promise<number> {
  return db.clients.filter((client) => client.status === "active").length;
}

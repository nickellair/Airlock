import type {
  Address,
  AddressVersion,
  ApprovedProductEvent,
  Client,
} from "@app/contracts";
import { api, maybe } from "@/lib/api/client";
import type { ApprovedQuery, ClientQuery } from "./queries";
import type {
  ApprovedProductRow,
  ClientSummary,
  Page,
} from "./view-models";

export async function listClients(query: ClientQuery): Promise<Page<ClientSummary>> {
  return api.get("/clients", {
    q: query.q,
    page: query.page,
    status: query.status,
  });
}

export async function getClient(clientId: string): Promise<Client | null> {
  return maybe(api.get<Client>(`/clients/${clientId}`));
}

/** The live branches. Removed ones are not returned; their history remains. */
export async function listAddresses(clientId: string): Promise<Address[]> {
  const client = await getClient(clientId);
  return client?.addresses ?? [];
}

/**
 * Every version of one address, newest first.
 *
 * Read on demand rather than with the address list: a client can have dozens
 * of addresses and nobody opens the history of all of them at once.
 */
export async function getAddressHistory(
  clientId: string,
  addressId: string,
): Promise<AddressVersion[]> {
  return api.get(`/clients/${clientId}/addresses/${addressId}/history`);
}

/** Every change to a client's range, newest first, a page at a time. */
export async function getRangeHistory(
  clientId: string,
  page: number,
): Promise<Page<ApprovedProductEvent>> {
  return api.get(`/clients/${clientId}/products/history`, { page });
}

/** A client's approved range: the most important table in the admin panel. */
export async function listApprovedProducts(
  clientId: string,
  query: ApprovedQuery,
): Promise<Page<ApprovedProductRow>> {
  return api.get(`/clients/${clientId}/products`, {
    q: query.q,
    page: query.page,
  });
}

/**
 * The sidebar count. Asked as a filtered list of one page rather than through
 * the dashboard summary, so a count the sidebar needs on every render does
 * not drag four other queries along with it.
 */
export async function countActiveClients(): Promise<number> {
  const { total } = await api.get<Page<ClientSummary>>("/clients", {
    status: "active",
  });
  return total;
}

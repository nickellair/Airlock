import type {
  ExportKind,
  ImportKind,
  ImportRowPreview,
  ImportRunSummary,
} from "@app/contracts";
import { api } from "@/lib/api/client";
import { listClients } from "./clients";

/**
 * Import and export, from the screens' point of view.
 *
 * The spec calls this "one flow, used everywhere": the same window opens from
 * Products, Clients, Delivery addresses, Approved prices and Orders, and only
 * the kind differs. So the per-place differences — what it is called, which
 * permission it needs, what the export is called — are a table here rather
 * than five near-identical components.
 */
export interface TransferPlace {
  kind: ImportKind;
  /** What the import adds or changes, in the window's own words. */
  title: string;
  /** The spec's "Import does" column, shown under the title. */
  does: string;
  /** The spec's "Rows matched by" column. People ask this constantly. */
  matchedBy: string;
  /** Null where the spec gives no export for this place. */
  exportKind: ExportKind | null;
}

export const TRANSFER: Record<Exclude<ImportKind, "photos">, TransferPlace> = {
  products: {
    kind: "products",
    title: "Products",
    does: "Adds new products and updates existing ones.",
    matchedBy: "Product code",
    exportKind: "products",
  },
  clients: {
    kind: "clients",
    title: "Clients",
    does: "Adds or updates client accounts.",
    matchedBy: "Client code",
    exportKind: "clients",
  },
  addresses: {
    kind: "addresses",
    title: "Delivery addresses",
    does: "Adds or updates branches.",
    matchedBy: "Client code + Label",
    exportKind: "addresses",
  },
  approvedProducts: {
    kind: "approvedProducts",
    title: "Approved products & prices",
    does: "Sets which products each client can order, at what price and MOQ.",
    matchedBy: "Client code + Product code",
    exportKind: "approvedProducts",
  },
  orders: {
    kind: "orders",
    title: "Order references",
    does: "Updates SO numbers only. Items and prices are never changed by import.",
    matchedBy: "Order reference",
    exportKind: "orders",
  },
  priceSheet: {
    kind: "priceSheet",
    title: "Acme price sheet",
    does: "Acme's own format: one tab per client, with CODE, PRODUCT, UOM, PRICE and REMARKS.",
    matchedBy: "Tab name + Product code",
    exportKind: null,
  },
};

export function listImportHistory(kind?: ImportKind): Promise<ImportRunSummary[]> {
  return api.get<ImportRunSummary[]>("/imports/history", { kind });
}

export function listImportRows(runId: string): Promise<ImportRowPreview[]> {
  return api.get<ImportRowPreview[]>(`/imports/runs/${runId}/rows`);
}

/**
 * Every client, as a code and a name, for assigning the tabs of Acme's price
 * sheet.
 *
 * Pages through the ordinary list rather than adding an endpoint for a
 * dropdown. The list is 50 at a time and this is the only caller, opened
 * only when somebody imports a price sheet — two requests for a hundred
 * clients is a fair price for not growing the API a second way to read the
 * same rows. The cap is there so a bug upstream cannot turn this into an
 * unbounded loop.
 */
const MAX_PAGES = 20;

export async function listClientOptions(): Promise<
  { code: string; name: string }[]
> {
  const options: { code: string; name: string }[] = [];

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await listClients({ page });
    options.push(
      ...result.rows.map((client) => ({ code: client.code, name: client.name })),
    );

    if (options.length >= result.total || result.rows.length === 0) break;
  }

  return options;
}

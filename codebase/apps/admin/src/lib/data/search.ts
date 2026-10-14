import { db } from "./mock/db";
import { orderTotals } from "@app/contracts";

/**
 * The command palette's one query.
 *
 * Results are grouped the way the spec describes: pages, clients, orders and
 * products. Searchable keys are client name and code, order reference and SO
 * number, and product name and code — not invoice number, which decision D6
 * removed from the product.
 */
export type SearchGroup = "Pages" | "Clients" | "Orders" | "Products";

export interface SearchResult {
  group: SearchGroup;
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

const PAGES: SearchResult[] = [
  { group: "Pages", id: "page-dashboard", title: "Dashboard", subtitle: "Overview", href: "/" },
  { group: "Pages", id: "page-orders", title: "Orders", subtitle: "The order book", href: "/orders" },
  { group: "Pages", id: "page-clients", title: "Clients", subtitle: "Accounts and ranges", href: "/clients" },
  { group: "Pages", id: "page-products", title: "Products", subtitle: "Catalogue", href: "/products" },
  { group: "Pages", id: "page-users", title: "Users", subtitle: "Acme staff", href: "/users" },
];

const LIMIT_PER_GROUP = 5;

function hit(query: string, ...fields: string[]) {
  const needle = query.toLowerCase();
  return fields.some((field) => field.toLowerCase().includes(needle));
}

export async function searchEverything(
  rawQuery: string,
): Promise<SearchResult[]> {
  const query = rawQuery.trim();
  if (query.length === 0) return PAGES;

  const results: SearchResult[] = [];

  results.push(...PAGES.filter((page) => hit(query, page.title)).slice(0, LIMIT_PER_GROUP));

  results.push(
    ...db.clients
      .filter((client) => hit(query, client.name, client.code, client.email))
      .slice(0, LIMIT_PER_GROUP)
      .map((client) => ({
        group: "Clients" as const,
        id: client.id,
        title: client.name,
        subtitle: client.code,
        href: `/clients/${client.id}`,
      })),
  );

  results.push(
    ...db.orders
      .filter((order) => hit(query, order.reference, order.soNumber ?? ""))
      .slice(0, LIMIT_PER_GROUP)
      .map((order) => {
        const client = db.clients.find((c) => c.id === order.clientId);
        const { totalFils } = orderTotals(order.lines);
        return {
          group: "Orders" as const,
          id: order.reference,
          title: order.reference,
          subtitle: `${client?.name ?? "Unknown"} · ${(totalFils / 100).toFixed(2)} AED`,
          href: `/orders?order=${order.reference}`,
        };
      }),
  );

  results.push(
    ...db.products
      .filter((product) => hit(query, product.name, product.code))
      .slice(0, LIMIT_PER_GROUP)
      .map((product) => ({
        group: "Products" as const,
        id: product.id,
        title: product.name,
        subtitle: `${product.code} · ${product.division}`,
        href: `/products?product=${product.id}`,
      })),
  );

  return results;
}

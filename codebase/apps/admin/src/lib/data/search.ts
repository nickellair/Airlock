import type { SearchHit } from "@app/contracts";
import { api } from "@/lib/api/client";

/**
 * The command palette's one query.
 *
 * The API returns the data hits; the four navigation entries and every href
 * are built here, because where a client lives in this app is this app's
 * business and not something the API should know.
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
  { group: "Pages", id: "page-contact", title: "Contact details", subtitle: "Contact Acme in the app", href: "/contact" },
];

const LIMIT_PER_GROUP = 5;

function hrefFor(hit: SearchHit): string {
  switch (hit.group) {
    case "Clients":
      return `/clients/${hit.id}`;
    case "Orders":
      return `/orders?order=${hit.id}`;
    case "Products":
      return `/products?product=${hit.id}`;
  }
}

export async function searchEverything(rawQuery: string): Promise<SearchResult[]> {
  const query = rawQuery.trim();
  if (query.length === 0) return PAGES;

  const matchingPages = PAGES.filter((page) =>
    page.title.toLowerCase().includes(query.toLowerCase()),
  ).slice(0, LIMIT_PER_GROUP);

  const hits = await api.get<SearchHit[]>("/search", { q: query });

  return [
    ...matchingPages,
    ...hits.map((hit) => ({ ...hit, href: hrefFor(hit) })),
  ];
}

"use server";

import { searchEverything, type SearchResult } from "@/lib/data/search";
import { requireSession } from "@/lib/auth/session";

/**
 * The palette's one query, run on the server.
 *
 * Searching server-side rather than shipping an index to the browser keeps the
 * client bundle small and means the catalogue can grow without the palette
 * getting heavier. It also keeps one client's data out of another's reach once
 * real permissions matter.
 */
export async function searchAction(query: string): Promise<SearchResult[]> {
  await requireSession();
  return searchEverything(query);
}

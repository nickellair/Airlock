import { MEDIA } from "./media.generated";
import { CATEGORY_FALLBACK } from "./media-fallback";

export { CATEGORY_FALLBACK };

/**
 * Resolving a product's photo.
 *
 * The look-and-feel rules are explicit: "If a product has no photo, use its
 * category photo, never a broken image." So this never returns a path that
 * cannot resolve — it falls back, and failing that returns undefined so the
 * caller renders the empty radial dome rather than a torn image icon.
 *
 * Phase 2 note: when imageUrl becomes a remote URL from the API, add the
 * http(s) branch here and nothing else in the app changes. That is the whole
 * reason components call this instead of require()ing anything themselves.
 */

/**
 * Category name -> the bundled tile used when a product has no photo.
 *
 * Exported so media.test.ts can assert every entry actually resolves.
 */

/** A bundled asset module, or undefined when nothing matches. */
export function productImage(
  imageUrl: string | undefined,
  category?: string,
): number | undefined {
  if (imageUrl && MEDIA[imageUrl]) return MEDIA[imageUrl];

  if (category) {
    const fallback = CATEGORY_FALLBACK[category];
    if (fallback && MEDIA[fallback]) return MEDIA[fallback];
  }

  return undefined;
}

/**
 * True when a path resolves to something bundled.
 *
 * Note there is deliberately no `categoryImage(category)` helper. The approved
 * design builds each category tile from its FIRST PRODUCT's photo
 * (CatalogHome.tsx:27), not from a category-to-image map — so the tile is a
 * selector concern, derived from the data, and CATEGORY_FALLBACK exists only
 * for a product whose own photo is missing.
 */
export function hasMedia(imageUrl: string): boolean {
  return Boolean(MEDIA[imageUrl]);
}

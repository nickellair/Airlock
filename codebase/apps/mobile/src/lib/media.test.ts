import { describe, expect, it } from "vitest";
import { BUNDLED_MEDIA } from "./media.manifest";
import { CATEGORY_FALLBACK } from "./media-fallback";
import { APPROVED_PRODUCTS } from "./data/fixtures/products.generated";

/**
 * Every product must resolve to an image.
 *
 * "If a product has no photo, use its category photo, never a broken image."
 * A fallback naming a file that was never bundled, or keyed on a category
 * spelling that does not occur in the data, fails SILENTLY: the card renders
 * an empty dome and nothing throws.
 *
 * THE CATEGORY LIST IS DERIVED FROM THE FIXTURE, NOT TYPED OUT. An earlier
 * version of this test asserted against a hand-written list of categories
 * that contained the same typo as the fallback map — "Jams Honey & Pickles"
 * where the data says "Jams, Honey & Pickles" — so it passed while nine
 * products were unresolvable. Deriving the expectation from the real data is
 * the only version of this test that can catch that.
 */
const bundled = new Set<string>(BUNDLED_MEDIA);

function resolves(imageUrl: string | undefined, category: string): boolean {
  if (imageUrl && bundled.has(imageUrl)) return true;
  const fallback = CATEGORY_FALLBACK[category];
  return Boolean(fallback && bundled.has(fallback));
}

describe("bundled media", () => {
  it("bundles the curated subset", () => {
    expect(BUNDLED_MEDIA.length).toBeGreaterThan(70);
    expect(BUNDLED_MEDIA.length).toBeLessThan(120);
  });

  it("uses /media/ paths throughout, so the API seam can swap them later", () => {
    expect(BUNDLED_MEDIA.filter((u) => !u.startsWith("/media/"))).toEqual([]);
  });

  it("resolves every fallback it names to a bundled file", () => {
    const unresolved = Object.entries(CATEGORY_FALLBACK)
      .filter(([, url]) => !bundled.has(url))
      .map(([category, url]) => `${category} -> ${url}`);

    expect(unresolved).toEqual([]);
  });

  it("resolves an image for every product in the approved range", () => {
    const broken = APPROVED_PRODUCTS.filter(
      (p) => !resolves(p.imageUrl, p.category),
    ).map((p) => `${p.code} (${p.category})`);

    expect(broken).toEqual([]);
  });

  it("gives every category a tile image", () => {
    // The approved design takes each tile from the first product in that
    // category, so a category only needs SOME product with a resolvable
    // image — not an entry in the fallback map. "Non-Food" is the case that
    // proves the difference: it has no fallback, but its products already
    // point at a bundled tile.
    const categories = [...new Set(APPROVED_PRODUCTS.map((p) => p.category))];

    const blank = categories.filter((category) => {
      const first = APPROVED_PRODUCTS.find((p) => p.category === category);
      return !first || !resolves(first.imageUrl, category);
    });

    expect(blank).toEqual([]);
  });
});

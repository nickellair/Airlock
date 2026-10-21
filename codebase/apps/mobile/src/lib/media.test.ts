import { describe, expect, it } from "vitest";
import { BUNDLED_MEDIA } from "./media.manifest";
import { CATEGORY_FALLBACK } from "./media-fallback";

/**
 * The fallback map and what is actually bundled must agree.
 *
 * A fallback naming a file that was never copied fails SILENTLY: the product
 * renders an empty dome instead of a photo and nothing throws. That is exactly
 * what the look-and-feel rule "never a broken image" exists to prevent, so it
 * is pinned here rather than left to a visual check.
 *
 * This imports the manifest and the pure-data fallback table, never media.ts
 * itself, and reads no files. media.generated.ts require()s .png paths that only Metro resolves,
 * and the manifest is written from the files copy-media.mjs actually copied —
 * so it is evidence of what shipped, not a restatement of intent.
 */
describe("bundled media", () => {
  it("bundles the curated subset", () => {
    // ~80 files and ~4.1MB. Far below the 219 files / 66MB in the prototype,
    // and in the same ballpark as the 23 files apps/admin ships.
    expect(BUNDLED_MEDIA.length).toBeGreaterThan(70);
    expect(BUNDLED_MEDIA.length).toBeLessThan(120);
  });

  it("uses /media/ paths throughout, so the API seam can swap them later", () => {
    const odd = BUNDLED_MEDIA.filter((url) => !url.startsWith("/media/"));
    expect(odd).toEqual([]);
  });

  it("resolves every category fallback", () => {
    const bundled = new Set(BUNDLED_MEDIA);
    const unresolved = Object.entries(CATEGORY_FALLBACK)
      .filter(([, url]) => !bundled.has(url))
      .map(([category, url]) => `${category} -> ${url}`);

    expect(unresolved).toEqual([]);
  });

  it("gives every grocery category a fallback", () => {
    // The 20 grocery categories in the prototype's client data. A category
    // with no entry here renders an empty tile on Shop.
    const categories = [
      "Bakery", "Beverages", "Butter & Dairy", "Canned", "Cereals",
      "Cheese & Dairy", "Coffee & Tea", "Dairy & Cream", "General Grocery",
      "Jams Honey & Pickles", "Japanese Food", "Mexican Food",
      "Oils & Ghee", "Pasta & Noodles", "Rice & Grains",
      "Sauces & Condiments", "Sauces & Dressings", "Spices & Nuts",
      "Spices & Seasonings",
    ];

    const uncovered = categories.filter((c) => !CATEGORY_FALLBACK[c]);
    expect(uncovered).toEqual([]);
  });
});

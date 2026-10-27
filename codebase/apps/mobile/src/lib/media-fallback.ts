/**
 * Category name -> the bundled tile shown when a product has no photo of its
 * own. The look-and-feel rule is "use its category photo, never a broken
 * image".
 *
 * A SEPARATE MODULE FROM media.ts ON PURPOSE. media.ts imports
 * media.generated.ts, which require()s .png files that only Metro can
 * resolve — so anything importing media.ts is unusable under plain Node. This
 * table is pure data, which lets media.test.ts check every entry against the
 * manifest of what was actually bundled.
 */
export const CATEGORY_FALLBACK: Record<string, string> = {
  Bakery: "/media/gourmet/categories/bakery.png",
  Beverages: "/media/gourmet/categories/beverages.png",
  "Butter & Dairy": "/media/gourmet/categories/dairy-and-cream.png",
  Canned: "/media/gourmet/categories/canned-food.png",
  Cereals: "/media/gourmet/categories/cereals.png",
  "Cheese & Dairy": "/media/gourmet/categories/dairy-and-cream.png",
  "Coffee & Tea": "/media/gourmet/categories/beverages.png",
  "Dairy & Cream": "/media/gourmet/categories/dairy-and-cream.png",
  "General Grocery": "/media/gourmet/categories/canned-food.png",
  "Jams, Honey & Pickles": "/media/gourmet/categories/pickle-jam-honey.png",
  "Japanese Food": "/media/gourmet/categories/japanese-food.png",
  "Mexican Food": "/media/gourmet/categories/mexican-food.png",
  "Oils & Ghee": "/media/gourmet/categories/oil-ghee.png",
  "Pasta & Noodles": "/media/gourmet/categories/pasta-noodles.png",
  "Rice & Grains": "/media/gourmet/categories/rice.png",
  "Sauces & Condiments": "/media/gourmet/categories/sauce-dressing.png",
  "Sauces & Dressings": "/media/gourmet/categories/sauce-dressing.png",
  "Spices & Nuts": "/media/gourmet/categories/pulses-spices.png",
  "Spices & Seasonings": "/media/gourmet/categories/pulses-spices.png",

  // The frozen categories ship per-item photography, so these are only
  // reached if a frozen line ever arrives without its own image. Each points
  // at a bundled item photo that reads as the category.
  "Poultry & Chicken":
    "/media/acme-frozen/products/poultry-chicken/items/Whole-Chicken.png",
  Beef: "/media/acme-frozen/products/beef/items/Striploin.png",
  "Lamb & Mutton": "/media/acme-frozen/products/lamb-mutton/items/Rack.png",
  Seafood: "/media/acme-frozen/products/seafood/items/Atlantic-Salmon.png",
  Vegetables: "/media/acme-frozen/products/vegetables/items/Broccoli.png",
  Potato: "/media/acme-frozen/products/potato/items/Steak-Fries.png",
};

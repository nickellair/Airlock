/**
 * The food distribution pack's data generator.
 *
 * Reads the curated product snapshot beside this file and returns the seed
 * records: staff, products, clients, approved ranges and orders. Nothing here
 * touches the network or the clock, and every random choice comes from one
 * seeded generator, so two runs give byte-identical output.
 *
 * Two kinds of record come out:
 *
 *  - Anchors: a handful of hand-written records the test suites name outright
 *    (a client, a product code, an order reference). They live in ANCHORS and
 *    in the two named clients below.
 *  - Bulk: everything else, built from the snapshot.
 *
 * All of it is invented. Product descriptions are generic produce from a
 * public-domain dataset; brands, pack sizes, prices, clients, people and
 * orders are made up here. See source/SOURCE.md.
 *
 * No dependencies, so any workspace can import it.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

const HERE = import.meta.dirname;

/** Order dates count back from this day. Fixed, so output never drifts. */
export const DEFAULT_ANCHOR_DATE = "2026-06-16";

export const DIVISION = "Acme Gourmet";

/** Invented brands. "Pantry" is the house brand. */
const BRANDS = ["Pantry", "Evermill", "Dunmere", "Quillfield", "Brackenby", "Thistlewick"];

// ---------------------------------------------------------------------------
// Deterministic randomness
// ---------------------------------------------------------------------------

function hash(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

/** mulberry32. Small, fast and good enough to shuffle a catalogue. */
function randomFrom(seed) {
  let state = hash(seed);
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (probability) => next() < probability,
    shuffle: (list) => {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

// ---------------------------------------------------------------------------
// The snapshot
// ---------------------------------------------------------------------------

/** A CSV line with quoted fields, which is all the snapshot needs. */
function parseCsvLine(line) {
  const cells = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      cells.push(cell);
      cell = "";
    } else cell += char;
  }
  cells.push(cell);
  return cells;
}

function readSnapshot() {
  const text = readFileSync(path.join(HERE, "source/usda-sr-legacy.csv"), "utf8");
  return text
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => {
      const [fdcId, category, description] = parseCsvLine(line);
      return { fdcId, category, description };
    });
}

// ---------------------------------------------------------------------------
// Catalogue
// ---------------------------------------------------------------------------

/**
 * The pack's own categories. Units are the ones the importer treats as
 * already normal, so an export re-imports as "no change".
 */
const CATEGORIES = {
  BAKE: { name: "Bakery & Flour", units: ["bag"], packings: ["1 x 25kg", "1 x 10kg", "10 x 1kg"], price: [1800, 9500] },
  RICE: { name: "Rice", units: ["bag"], packings: ["1 x 20kg", "4 x 5kg", "1 x 5kg"], price: [2200, 12000] },
  PNS: { name: "Pulses, Nuts & Spices", units: ["kg", "bag"], packings: ["1 x 1kg", "10 x 1kg", "1 x 5kg"], price: [900, 14000] },
  JHP: { name: "Sauces, Jars & Pickles", units: ["bottle", "case"], packings: ["12 x 700g", "6 x 1L", "1 x 4L"], price: [1200, 8000] },
  EVE: { name: "Everyday Dairy & Eggs", units: ["block", "case"], packings: ["1 x 2kg", "12 x 250g", "10 x 1kg"], price: [1500, 16000] },
  OIL: { name: "Oils & Fats", units: ["bottle", "tin", "pail"], packings: ["12 x 1L", "1 x 5L", "1 x 20L"], price: [1400, 21000] },
  CANN: { name: "Canned", units: ["case", "tin"], packings: ["24 x 400g", "6 x 2.5kg", "12 x 800g"], price: [1100, 9000] },
  SEA: { name: "Seafood", units: ["kg", "case"], packings: ["1 x 1kg", "10 x 1kg", "1 x 5kg"], price: [2500, 29000] },
  PLT: { name: "Poultry", units: ["case"], packings: ["10 x 1kg", "1 x 10kg", "12 x 900g"], price: [3200, 19000] },
  MEAT: { name: "Meat", units: ["case", "kg"], packings: ["1 x 10kg", "1 x 1kg", "4 x 2.5kg"], price: [4200, 29500] },
  VEG: { name: "Vegetables", units: ["case", "kg"], packings: ["1 x 10kg", "4 x 2.5kg", "1 x 1kg"], price: [600, 7000] },
  FRT: { name: "Fruit", units: ["case", "kg"], packings: ["1 x 10kg", "1 x 5kg", "1 x 1kg"], price: [800, 9000] },
  MEX: { name: "Mexican Food", units: ["case"], packings: ["12 x 500g", "6 x 1kg", "24 x 200g"], price: [1300, 8500] },
};

/** At most this many snapshot rows per category, so the catalogue stays browsable. */
const PER_CATEGORY = 48;

/** Words that only turn up on Mexican lines. "Chile" and "chili" are too broad: they sweep in any hot sauce. */
const MEXICAN = /\b(tortilla|salsa|jalapeno|masa|queso|tomatillo|nopales|taco)\b/i;

function categoryFor(row) {
  if (/\bcanned\b/i.test(row.description)) return "CANN";
  if (MEXICAN.test(row.description)) return "MEX";
  switch (row.category) {
    case "Cereal Grains and Pasta":
      return /\brice\b/i.test(row.description) ? "RICE" : "BAKE";
    case "Legumes and Legume Products":
    case "Nut and Seed Products":
    case "Spices and Herbs":
      return "PNS";
    case "Soups, Sauces, and Gravies":
      return "JHP";
    case "Dairy and Egg Products":
      return "EVE";
    case "Fats and Oils":
      return "OIL";
    case "Finfish and Shellfish Products":
      return "SEA";
    case "Poultry Products":
      return "PLT";
    case "Beef Products":
    case "Lamb, Veal, and Game Products":
      return "MEAT";
    case "Vegetables and Vegetable Products":
      return "VEG";
    case "Fruits and Fruit Juices":
      return "FRT";
    default:
      return null;
  }
}

/** "1 x 20kg" -> "20KG": the size a trade name ends with. */
function sizeOf(packing) {
  return packing.split(" x ").at(-1).toUpperCase();
}

/**
 * "Fish, tuna, fresh, bluefin, raw" -> "FISH TUNA FRESH BLUEFIN RAW". The
 * word "canned" goes: the Canned category says it, and a name that repeats
 * its category is noise.
 */
function tradeWords(description) {
  return description
    .replace(/\bcanned\b,?/gi, " ")
    .replace(/[^A-Za-z0-9%&/ -]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

/**
 * Hand-written products. The test suites name these codes, and say what each
 * must be. Applied over the generated catalogue: a code that already exists
 * is overridden, one that does not is added.
 */
const ANCHORS = [
  { code: "BAKE0005", name: "DUNMERE CHAKKI FRESH ATTA 10KG", brand: "Dunmere", packing: "1 x 10kg", unit: "bag", basePriceFils: 2650 },
  { code: "BAKE0012", name: "PANTRY TEMPURA FLOUR 1KG", brand: "Pantry", packing: "10 x 1kg", unit: "bag", basePriceFils: 5400 },
  { code: "BAKE0072", unit: "case" },
  { code: "PNS0001", name: "PANTRY AJWAN SEED 1KG", brand: "Pantry", packing: "1 x 1kg", unit: "kg", basePriceFils: 1850 },
  { code: "PNS0003", name: "EVERMILL ALMOND POWDER 1KG", brand: "Evermill", packing: "1 x 1kg", unit: "kg", basePriceFils: 3450 },
  { code: "JHP0012", name: "PANTRY CAPERS IN BRINE 700G", brand: "Pantry", packing: "12 x 700g", unit: "case", basePriceFils: 6200 },
  { code: "RICE0010", name: "DUNMERE BASMATI RICE 5KG", brand: "Dunmere", packing: "4 x 5kg", unit: "bag", basePriceFils: 7800 },
  { code: "EVE0003", unit: "piece" },
];

/** Codes the photo suites upload against. Each must exist. */
const MUST_EXIST = ["BAKE0003", "BAKE0007", "BAKE0021", "BAKE0025", "BAKE0027", "BAKE0030", "BAKE0040", "BAKE0046", "BAKE0065", "BAKE0072"];

/** Generic bakery lines, used to fill a code the snapshot did not reach. */
const BAKERY_FILLERS = [
  "ICING SUGAR", "BAKING POWDER", "INSTANT DRY YEAST", "COCOA POWDER", "VANILLA ESSENCE",
  "BREAD IMPROVER", "CUSTARD POWDER", "CORN STARCH", "GELATINE POWDER", "DESICCATED COCONUT",
  "DARK CHOCOLATE CHIPS", "GLUCOSE SYRUP", "RAINBOW SPRINKLES", "PUFF PASTRY SHEETS", "BREADCRUMBS",
  "VANILLA CAKE MIX", "CHOCOLATE CAKE MIX", "PIZZA BASE MIX", "CROISSANT DOUGH", "WHIPPING CREAM POWDER",
  "ALMOND FLAKES", "GOLDEN SYRUP", "BAKING SODA", "CREAM OF TARTAR", "FONDANT ICING",
];

function slug(text) {
  return text.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function categoryImage(categoryName) {
  return `/media/categories/${slug(categoryName)}.png`;
}

function buildProducts(random) {
  const byPrefix = new Map(Object.keys(CATEGORIES).map((prefix) => [prefix, []]));
  for (const row of readSnapshot()) {
    const prefix = categoryFor(row);
    if (prefix) byPrefix.get(prefix).push(row);
  }

  const products = [];
  const taken = new Set();
  for (const [prefix, rows] of byPrefix) {
    const spec = CATEGORIES[prefix];
    const chosen = random.shuffle(rows).slice(0, PER_CATEGORY);
    // Tuna is asked for by name, so it is never left to the shuffle.
    if (prefix === "SEA" && !chosen.some((row) => /tuna/i.test(row.description))) {
      const tuna = rows.find((row) => /tuna/i.test(row.description));
      if (tuna) chosen[0] = tuna;
    }
    chosen.forEach((row, index) => {
      const brand = random.chance(0.55) ? "Pantry" : random.pick(BRANDS);
      const packing = random.pick(spec.packings);
      let name = `${brand.toUpperCase()} ${tradeWords(row.description)} ${sizeOf(packing)}`;
      // Two rows can read alike once cleaned. A name is how staff tell them apart.
      if (taken.has(name)) name = `${name} NO ${index + 1}`;
      taken.add(name);
      const code = `${prefix}${String(index + 1).padStart(4, "0")}`;
      const product = {
        id: `P-${code}`,
        code,
        name,
        brand,
        division: DIVISION,
        category: spec.name,
        packing,
        unit: random.pick(spec.units),
        // Whole dirhams and halves: prices a person would have typed.
        basePriceFils: Math.round(random.int(spec.price[0], spec.price[1]) / 50) * 50,
        imageUrl: categoryImage(spec.name),
        status: random.chance(0.04) ? "inactive" : "active",
      };
      if (random.chance(0.06)) product.tag = random.pick(["Best seller", "Premium", "Chef's pick"]);
      if (random.chance(0.12)) product.moq = random.int(2, 6);
      products.push(product);
    });
  }

  const byCode = new Map(products.map((product) => [product.code, product]));
  const usedFillers = new Set();
  const fill = (code) => {
    const prefix = code.replace(/\d+$/, "");
    const spec = CATEGORIES[prefix];
    const number = Number(code.slice(prefix.length));
    const packing = spec.packings[number % spec.packings.length];
    // The first filler nobody has used, so a filled code reads like any other
    // line. Only a category with no fillers falls back to a numbered name.
    const base = prefix === "BAKE" ? BAKERY_FILLERS.find((candidate) => !usedFillers.has(candidate)) : undefined;
    if (base) usedFillers.add(base);
    const name = base ? `PANTRY ${base} ${sizeOf(packing)}` : `PANTRY ${spec.name.toUpperCase()} LINE ${number} ${sizeOf(packing)}`;
    taken.add(name);
    const product = {
      id: `P-${code}`,
      code,
      name,
      brand: "Pantry",
      division: DIVISION,
      category: spec.name,
      packing,
      unit: spec.units[0],
      basePriceFils: 1500 + (number % 40) * 150,
      imageUrl: categoryImage(spec.name),
      status: "active",
    };
    products.push(product);
    byCode.set(code, product);
    return product;
  };

  for (const code of MUST_EXIST) if (!byCode.has(code)) fill(code);
  for (const anchor of ANCHORS) {
    const product = byCode.get(anchor.code) ?? fill(anchor.code);
    Object.assign(product, anchor, { status: "active" });
    // An anchor is named for what it is; a minimum or a tag would be an accident.
    delete product.moq;
    delete product.tag;
  }
  // Uploads replace a photo and put it back, which needs the product on sale.
  for (const code of MUST_EXIST) byCode.get(code).status = "active";

  return products.sort((a, b) => a.code.localeCompare(b.code));
}

// ---------------------------------------------------------------------------
// People and clients
// ---------------------------------------------------------------------------

const STAFF = [
  {
    id: "S-ADMIN-001",
    name: "Acme Admin",
    email: "admin@acmefoods.example",
    role: "Administrator",
    permissions: ["manageProducts", "manageClients", "managePricing", "viewOrders", "updateOrderStatus", "manageUsers"],
    status: "active",
    hasPassword: true,
  },
];

const NAME_FIRST = ["Juniper", "Saffron", "Harvest", "Olive", "Cedar", "Lantern", "Marble", "Indigo", "Amber", "Willow", "Ember", "Pepper", "Quince", "Tamarind", "Basil", "Thyme", "Fennel", "Sorrel", "Clove", "Mulberry"];
const NAME_SECOND = ["Table", "Grill", "Bistro", "Canteen", "Brasserie", "Deli", "Bakehouse", "Dining Room", "Catering", "Hotel", "Eatery", "Tavern", "Larder"];
const AREAS = ["Al Quoz, Dubai", "Deira, Dubai", "Jumeirah, Dubai", "Business Bay, Dubai", "Al Nahda, Sharjah", "Mussafah, Abu Dhabi", "Al Reem Island, Abu Dhabi", "Ajman Corniche, Ajman"];
const SITE_CONTACTS = ["Store Manager", "Head Chef", "Receiving Clerk", "Kitchen Manager", "Purchasing Officer"];
const TERMS = ["30 days from invoice", "45 days from invoice", "Cash on delivery", "15 days from invoice"];

/** Codes the test suites create for themselves. */
const RESERVED_CLIENT_CODES = new Set(["TST-T-0001", "TST-Z-9999", "TST-N-0001"]);

/**
 * A number nobody can be reached on. +999 is not a country: the code is
 * unassigned, so nothing dialled with it connects. A plausible local number
 * would risk being somebody's.
 */
function phone(n) {
  return `+999 4 555 ${String(n % 10000).padStart(4, "0")}`;
}

function address(id, label, line, area, siteContact, n) {
  // Key order matters: an order's frozen copy is compared as JSON.
  return { id, label, line, area, siteContact, phone: phone(n) };
}

function buildClients(random) {
  const copperPot = {
    id: "C-CPK-001",
    code: "TST-B-0001",
    name: "Copper Pot Kitchen",
    contactName: "Store Manager",
    email: "procurement@copperpot.example",
    phone: phone(200),
    paymentTerms: "30 days from invoice",
    creditLimitFils: 2_500_000,
    accountManagerId: STAFF[0].id,
    status: "active",
    addresses: [
      // Invented outlet names. Only the cities are real.
      ["Karama", "Karama, Dubai"],
      ["Harbour Road", "Deira, Dubai"],
      ["Old Souk", "Al Nahda, Sharjah"],
      ["Garden Quarter", "Jumeirah, Dubai"],
      ["North Gate", "Al Nahda, Sharjah"],
      ["Lakeside", "Al Reem Island, Abu Dhabi"],
      ["Station Square", "Mussafah, Abu Dhabi"],
    ].map(([label, area], index) =>
      address(`A-CPK-${String(index + 1).padStart(2, "0")}`, label, `Copper Pot Kitchen, ${label}, Receiving Dock`, area, "Store Manager, Receiving", 201 + index),
    ),
  };

  const saltwater = {
    id: "C-SFB-001",
    code: "TST-B-0002",
    name: "Saltwater Fish Bar",
    contactName: "Head Chef",
    email: "kitchen@saltwaterfishbar.example",
    phone: phone(300),
    paymentTerms: "30 days from invoice",
    creditLimitFils: 1_000_000,
    accountManagerId: STAFF[0].id,
    status: "active",
    addresses: [
      address("A-SFB-01", "Marina", "Saltwater Fish Bar, Marina Walk, Service Entrance", "Dubai Marina, Dubai", "Head Chef", 301),
      address("A-SFB-02", "Creek", "Saltwater Fish Bar, Creekside, Loading Bay", "Deira, Dubai", "Kitchen Manager", 302),
    ],
  };

  const clients = [copperPot, saltwater];
  const names = random.shuffle(NAME_FIRST.flatMap((first) => NAME_SECOND.map((second) => `${first} ${second}`))).slice(0, 50);
  names.forEach((name, index) => {
    const number = index + 3;
    let code = `TST-${name[0]}-${String(number).padStart(4, "0")}`;
    if (RESERVED_CLIENT_CODES.has(code)) code = `TST-${name[0]}-${String(number + 5000).padStart(4, "0")}`;
    const key = slug(name);
    const sites = random.int(1, 3);
    clients.push({
      id: `C-${String(number).padStart(4, "0")}`,
      code,
      name,
      contactName: random.pick(SITE_CONTACTS),
      email: `orders@${key.replace(/-/g, "")}.example`,
      phone: phone(400 + index * 7),
      paymentTerms: random.pick(TERMS),
      creditLimitFils: random.chance(0.4) ? random.int(5, 40) * 50_000 : null,
      accountManagerId: STAFF[0].id,
      status: random.chance(0.1) ? "inactive" : "active",
      addresses: Array.from({ length: sites }, (_, site) => {
        const area = AREAS[(index + site) % AREAS.length];
        const label = site === 0 ? "Main" : `Site ${site + 1}`;
        return address(`A-${String(number).padStart(4, "0")}-${site + 1}`, label, `${name}, ${label} Kitchen, Goods In`, area, random.pick(SITE_CONTACTS), 500 + index * 11 + site);
      }),
    });
  });
  return clients;
}

// ---------------------------------------------------------------------------
// Approved ranges
// ---------------------------------------------------------------------------

function searchable(product) {
  return `${product.name} ${product.code} ${product.brand} ${product.category} ${product.division}`.toLowerCase();
}

/** A fixed price for one client: the base price, or a few per cent either side. */
function clientPrice(random, product) {
  if (random.chance(0.65)) return product.basePriceFils;
  const factor = 1 + random.int(-12, 12) / 100;
  return Math.max(50, Math.round((product.basePriceFils * factor) / 5) * 5);
}

function line(random, client, product, overrides = {}) {
  return { clientId: client.id, productId: product.id, clientPriceFils: clientPrice(random, product), ...overrides };
}

function buildApproved(random, products, clients) {
  const byCode = new Map(products.map((product) => [product.code, product]));
  const active = products.filter((product) => product.status === "active");
  const approved = [];

  // Copper Pot Kitchen: 195 lines. It is asked for flour by another word, so
  // its range carries the atta and no other flour to crowd it off the list.
  const [copperPot, saltwater, ...rest] = clients;
  const copperRequired = ["PNS0001", "BAKE0005", "EVE0003", "BAKE0003", "BAKE0072"];
  const copperPool = random
    .shuffle(active.filter((product) => !copperRequired.includes(product.code) && !/flour|maida|atta/.test(searchable(product))))
    // Every Mexican line first: this client is the one that can browse them.
    .sort((a, b) => Number(b.category === "Mexican Food") - Number(a.category === "Mexican Food"));
  const copperRange = [...copperRequired.map((code) => byCode.get(code)), ...copperPool.slice(0, 195 - copperRequired.length)];
  for (const product of copperRange) {
    // A sheet note, "MINIMUM 10PC", is where this minimum comes from.
    approved.push(line(random, copperPot, product, product.code === "EVE0003" ? { moq: 10 } : {}));
  }

  // Saltwater Fish Bar: 59 lines, and several things it must not hold. It is
  // the client the assistant suites sign in as, so its range is what proves
  // "only your own range" and "nothing made up".
  const forbidden = /ajwan|seed|wagyu|mexican|truffle|premium|caper|flour|almond/;
  const saltwaterRequired = ["PNS0003", "JHP0012", "RICE0010", "BAKE0012"];
  const take = (prefix, count) =>
    random
      .shuffle(active.filter((product) => product.code.startsWith(prefix) && !saltwaterRequired.includes(product.code) && !forbidden.test(searchable(product))))
      .slice(0, count);
  const saltwaterRange = [
    ...saltwaterRequired.map((code) => byCode.get(code)),
    ...take("CANN", 8),
    ...take("OIL", 8),
    ...take("RICE", 4),
    ...take("SEA", 22),
    ...take("VEG", 8),
    ...take("JHP", 5),
  ];
  if (saltwaterRange.length !== 59) throw new Error(`Saltwater Fish Bar has ${saltwaterRange.length} lines, not 59`);
  for (const product of saltwaterRange) {
    approved.push(line(random, saltwater, product, product.code === "PNS0003" ? { clientPriceFils: 3_300 } : {}));
  }

  for (const client of rest) {
    for (const product of random.shuffle(active).slice(0, random.int(8, 40))) {
      approved.push(line(random, client, product));
    }
  }

  // An import suite sets this product to 3.75 for the first clients by code
  // and expects a change, so nobody may already hold it at that price.
  for (const item of approved) {
    if (item.productId === "P-BAKE0003" && item.clientPriceFils === 375) item.clientPriceFils = 380;
  }
  return approved;
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

function at(anchorDate, daysAgo, hour, minute) {
  const day = new Date(`${anchorDate}T00:00:00.000Z`);
  day.setUTCDate(day.getUTCDate() - daysAgo);
  day.setUTCHours(hour, minute, 0, 0);
  return day.toISOString();
}

function buildOrders(random, anchorDate, products, clients, approved) {
  const byId = new Map(products.map((product) => [product.id, product]));
  const [copperPot, saltwater] = clients;
  const rangeOf = (client) =>
    approved
      .filter((item) => item.clientId === client.id)
      .map((item) => ({ item, product: byId.get(item.productId) }))
      .filter(({ product }) => product.status === "active");

  const copperRange = rangeOf(copperPot);
  const saltwaterRange = rangeOf(saltwater);

  const order = (reference, client, addressIndex, status, soNumber, daysAgo, picks) => {
    const placedAt = at(anchorDate, daysAgo, 9, 12);
    const history = [{ at: placedAt, by: client.name, action: "Placed" }];
    if (status !== "placed") history.push({ at: at(anchorDate, daysAgo, 10, 42), by: "Acme Admin", action: "Acknowledged" });
    if (status === "delivered") history.push({ at: at(anchorDate, daysAgo - 1, 15, 5), by: "Acme Admin", action: "Delivered" });
    const record = {
      reference,
      status,
      clientId: client.id,
      addressId: client.addresses[addressIndex].id,
      address: client.addresses[addressIndex],
      lines: picks.map(([entry, quantity]) => ({
        productId: entry.product.id,
        name: entry.product.name,
        brand: entry.product.brand,
        packing: entry.item.packing ?? entry.product.packing,
        unit: entry.item.unit ?? entry.product.unit,
        quantity: Math.max(quantity, entry.item.moq ?? entry.product.moq ?? 1),
        unitPriceFils: entry.item.clientPriceFils,
      })),
      placedAt,
      history,
    };
    if (soNumber) record.soNumber = soNumber;
    return record;
  };

  const some = (range, count) => random.shuffle(range).slice(0, count).map((entry) => [entry, random.int(2, 8)]);
  // The line both of Saltwater's orders share is what gives it a "usual".
  const usual = saltwaterRange.find(({ product }) => product.code === "RICE0010");
  const others = saltwaterRange.filter((entry) => entry !== usual);

  return [
    order("AC-841205", copperPot, 0, "placed", null, 0, some(copperRange, 6)),
    order("AC-841301", copperPot, 1, "acknowledged", "AC-G-LSO/55021", 2, some(copperRange, 5)),
    order("AC-840992", copperPot, 2, "acknowledged", "AC-G-LSO/55890", 5, some(copperRange, 4)),
    order("AC-840701", copperPot, 0, "delivered", "AC-G-ESO/55340", 12, some(copperRange, 7)),
    order("AC-841108", saltwater, 0, "placed", null, 1, [[usual, 3], ...some(others, 4)]),
    order("AC-840845", saltwater, 1, "delivered", "AC-G-ESO/55702", 9, [[usual, 2], ...some(others, 3)]),
  ];
}

// ---------------------------------------------------------------------------
// The sample price sheet
// ---------------------------------------------------------------------------

/** A unit as a price sheet's REMARKS column spells it. */
const SHEET_UNIT = { case: "CASE", piece: "PC", kg: "KG", bag: "BAG", tin: "TIN", block: "BLOCK", bottle: "BOTTLE", pail: "PAIL" };

/** "1 x 20kg" as a sheet writes it: "1X20KG". */
function sheetPacking(packing) {
  return packing.replace(/\s*x\s*/g, "X").toUpperCase();
}

/**
 * A workbook with one tab per client, in the layout distributors keep price
 * lists in. It is the same data the seed writes, so importing it should
 * report no change, which is the sharpest test the importer has.
 *
 * It carries the awkwardness a real sheet does, on purpose: each tab heads its
 * columns differently, one header has a trailing space, some names carry a
 * bookkeeping prefix, a minimum sits in the unit column, four rows ask for a
 * unit the catalogue does not use, and one tab belongs to nobody.
 */
function buildPriceSheet(products, clients, approved) {
  const byId = new Map(products.map((product) => [product.id, product]));
  const rowsFor = (client) =>
    approved
      .filter((item) => item.clientId === client.id)
      .map((item) => ({ item, product: byId.get(item.productId) }))
      .sort((a, b) => a.product.code.localeCompare(b.product.code));
  const row = ({ item, product }, index, unitText) => {
    const unit = item.unit ?? product.unit;
    // The sheet has no minimum column, so a minimum rides in the unit cell as
    // "MINIMUM 10PC", which the importer reads back as pieces. For any other
    // unit that would quietly change the unit, so refuse to write it.
    if (item.moq && unit !== "piece") {
      throw new Error(`${product.code}: a price sheet can only carry a minimum for a product sold by the piece, not by the ${unit}`);
    }
    return cells({ item, product }, index, unitText);
  };
  const cells = ({ item, product }, index, unitText) => [
    product.code,
    index % 9 === 4 ? `# ${product.name}` : product.name,
    sheetPacking(item.packing ?? product.packing),
    item.clientPriceFils / 100,
    unitText ?? (item.moq ? `MINIMUM ${item.moq}PC` : SHEET_UNIT[item.unit ?? product.unit]),
  ];

  const [copperPot, saltwater] = clients;
  const saltwaterRows = rowsFor(saltwater);
  // Four lines this client takes by the piece where the catalogue sells a
  // case. The seed leaves them alone, so the import reports them as updates.
  const byPiece = new Set(
    saltwaterRows
      .filter(({ product }) => product.unit === "case")
      .slice(0, 4)
      .map(({ product }) => product.code),
  );
  if (byPiece.size !== 4) throw new Error("Saltwater Fish Bar needs four case lines for the price sheet");

  // A tab for a client nobody created: sixty products that exist, six that do not.
  const taken = new Set(saltwaterRows.map(({ product }) => product.code));
  const strangers = products
    .filter((product) => product.status === "active" && !taken.has(product.code))
    .filter((_, index) => index % 7 === 0)
    .slice(0, 60);
  if (strangers.length !== 60) throw new Error(`The unmatched tab needs 60 catalogue products and found ${strangers.length}`);

  return [
    {
      name: copperPot.name.toUpperCase(),
      header: ["ACME PRODUCT CODE", "PRODUCT", "UOM", "PRICE AS PER UOM ", "REMARKS"],
      rows: rowsFor(copperPot).map((entry, index) => row(entry, index)),
    },
    {
      name: saltwater.name.toUpperCase(),
      header: ["CODE", "PRODUCT", "UOM", "PRICE", "REMARKS"],
      rows: saltwaterRows.map((entry, index) => row(entry, index, byPiece.has(entry.product.code) ? "PC" : undefined)),
    },
    {
      name: "HARBOUR LANE CAFE",
      header: ["PRODUCT CODE", "DESCRIPTION", "PACKING", "CLIENT PRICE", "UNIT"],
      rows: [
        ...strangers.map((product) => [product.code, product.name, sheetPacking(product.packing), product.basePriceFils / 100, SHEET_UNIT[product.unit]]),
        ...Array.from({ length: 6 }, (_, index) => [`HLC90${String(index + 1).padStart(2, "0")}`, `PANTRY DISCONTINUED LINE NO ${index + 1}`, "1X1KG", 12.5 + index, "KG"]),
      ],
    },
  ];
}

// ---------------------------------------------------------------------------

/**
 * Everything the seed reads.
 *
 * @param {{ seed?: string, anchorDate?: string }} [options]
 */
export function generate(options = {}) {
  const seed = options.seed ?? "airlock-food-pack-1";
  // Unset and empty both mean the default: an exported-but-empty variable is
  // a common accident, and an invalid date would only fail deep in the orders.
  const anchorDate = options.anchorDate || DEFAULT_ANCHOR_DATE;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(anchorDate) || Number.isNaN(Date.parse(`${anchorDate}T00:00:00.000Z`))) {
    throw new Error(`The fixture date must be a day written YYYY-MM-DD, not "${anchorDate}"`);
  }
  // One stream per section, so adding a client does not reshuffle the catalogue.
  const products = buildProducts(randomFrom(`${seed}:products`));
  const clients = buildClients(randomFrom(`${seed}:clients`));
  const approved = buildApproved(randomFrom(`${seed}:approved`), products, clients);
  const orders = buildOrders(randomFrom(`${seed}:orders`), anchorDate, products, clients, approved);
  const staff = STAFF.map((member) => ({ ...member, lastSignInAt: at(anchorDate, 0, 7, 55) }));
  return { staff, products, clients, approved, orders };
}

/** The sample price sheet for the same data: tabs of a header and rows. */
export function generatePriceSheet(options = {}) {
  const { products, clients, approved } = generate(options);
  return buildPriceSheet(products, clients, approved);
}

export const CATEGORY_NAMES = Object.values(CATEGORIES).map((category) => category.name);

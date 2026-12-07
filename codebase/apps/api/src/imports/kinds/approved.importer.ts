import { isSuspiciousPriceChange } from "@app/contracts";
import { aed, changed, type Importer, type RowVerdict } from "../importer.js";
import {
  cleanText,
  formatPacking,
  normaliseUnit,
  packingKey,
  parseInteger,
  parseMoq,
  parsePriceFils,
} from "../normalise.js";
import {
  appendRangeEvents,
  rangeDiff,
  type RangeEventInput,
} from "../../clients/range-events.js";

interface ApprovedValues {
  clientCode: string;
  productCode: string;
  clientPriceFils: number;
  moq: number | null;
  packing: string;
  unit: string;
}

interface Loaded {
  clientIdByCode: Map<string, string>;
  product: Map<string, { id: string; packing: string; unit: string }>;
  /** "clientCode::productCode" to what the client pays today. */
  existing: Map<string, {
    clientPriceFils: number; moq: number | null;
    packing: string | null; unit: string | null;
  }>;
}

const keyOf = (clientCode: string, productCode: string) =>
  `${clientCode}::${productCode}`;

/**
 * Approved products and prices: which products each client may order, at what
 * price. Matched on client code plus product code.
 *
 * This is the import that decides money, so it is the one with the price
 * warning: a line whose price moves by more than a fifth is flagged rather
 * than waved through, because a misplaced decimal point here bills a client
 * ten times over.
 *
 * The per-client packing and unit are only stored when they genuinely differ
 * from the product's own — "1X20KG" and "1 x 20kg" are the same packing
 * written two ways, and recording that as an override would be noise.
 */
export const approvedImporter: Importer<ApprovedValues, Loaded> = {
  kind: "approvedProducts",

  columns: {
    clientCode: ["Client code"],
    productCode: ["Product code", "Code", "Acme product code"],
    clientPrice: ["Client price", "Price", "Price as per UOM"],
    moq: ["MOQ", "Minimum order quantity"],
    packing: ["Packing", "UOM"],
    unit: ["Unit", "Remarks"],
  },

  required: ["clientCode", "productCode", "clientPrice"],

  template: {
    header: ["Client code", "Product code", "Client price", "MOQ", "Packing", "Unit"],
    examples: [
      ["GLC-B-0001", "BAKE0003", "2.56", "", "1 x 1kg", "kg"],
      ["GLC-B-0001", "BAKE0007", "97.28", "2", "48 x 100g", "piece"],
    ],
  },

  parse(values) {
    const clientCode = cleanText(values.clientCode).toUpperCase();
    const productCode = cleanText(values.productCode).toUpperCase();
    const label =
      [clientCode, productCode].filter(Boolean).join(" · ") || "(blank row)";

    if (!clientCode) return { ok: false, reason: "Client code is missing", label };
    if (!productCode) return { ok: false, reason: "Product code is missing", label };

    const clientPriceFils = parsePriceFils(values.clientPrice);
    if (clientPriceFils === null) {
      return { ok: false, reason: "Price is missing", label };
    }

    return {
      ok: true,
      key: keyOf(clientCode, productCode),
      label,
      values: {
        clientCode,
        productCode,
        clientPriceFils,
        // Acme's own price sheet has no MOQ column: the minimum rides in the
        // REMARKS cell as "MINIMUM 10PC", beside the unit. Reading only a
        // dedicated column silently wiped those minimums on re-import.
        moq: parseInteger(values.moq) ?? parseMoq(values.unit) ?? null,
        packing: formatPacking(values.packing),
        unit: values.unit ? normaliseUnit(values.unit) : "",
      },
    };
  },

  async load(prisma, rows) {
    const clientCodes = [...new Set(rows.map((row) => row.clientCode))];
    const productCodes = [...new Set(rows.map((row) => row.productCode))];

    const [clients, products] = await Promise.all([
      prisma.client.findMany({
        where: { code: { in: clientCodes } },
        select: { id: true, code: true },
      }),
      prisma.product.findMany({
        where: { code: { in: productCodes }, archivedAt: null },
        select: { id: true, code: true, name: true, packing: true, unit: true },
      }),
    ]);

    const approved = await prisma.approvedProduct.findMany({
      where: {
        clientId: { in: clients.map((client) => client.id) },
        productId: { in: products.map((product) => product.id) },
      },
      select: {
        clientPriceFils: true, moq: true, packing: true, unit: true,
        client: { select: { code: true } },
        product: { select: { code: true } },
      },
    });

    return {
      clientIdByCode: new Map(clients.map((client) => [client.code, client.id])),
      product: new Map(products.map((product) => [product.code, product])),
      existing: new Map(
        approved.map((row) => [keyOf(row.client.code, row.product.code), row]),
      ),
    };
  },

  diff(values, loaded): RowVerdict {
    if (!loaded.clientIdByCode.has(values.clientCode)) {
      return {
        verdict: "needsAttention",
        changes: [],
        reason: `Unknown client code ${values.clientCode}`,
      };
    }

    const product = loaded.product.get(values.productCode);
    if (!product) {
      return {
        verdict: "needsAttention",
        changes: [],
        reason: `Unknown product code ${values.productCode}`,
      };
    }

    const overrides = overridesFor(values, product);
    const existing = loaded.existing.get(keyOf(values.clientCode, values.productCode));

    if (!existing) return { verdict: "new", changes: [] };

    const changes = [
      ...changed(
        "Client price",
        aed(existing.clientPriceFils),
        aed(values.clientPriceFils),
      ),
      ...changed("MOQ", existing.moq, values.moq),
      ...changed("Packing", existing.packing, overrides.packing),
      ...changed("Unit", existing.unit, overrides.unit),
    ];

    if (changes.length === 0) return { verdict: "unchanged", changes: [] };

    const warning = isSuspiciousPriceChange(
      existing.clientPriceFils,
      values.clientPriceFils,
    )
      ? `${aed(existing.clientPriceFils)} → ${aed(values.clientPriceFils)}. Typo?`
      : undefined;

    return { verdict: "updated", changes, ...(warning ? { warning } : {}) };
  },

  async apply(prisma, rows, staff, runId) {
    const clientCodes = [...new Set(rows.map((row) => row.clientCode))];
    const productCodes = [...new Set(rows.map((row) => row.productCode))];

    const [clients, products] = await Promise.all([
      prisma.client.findMany({
        where: { code: { in: clientCodes } },
        select: { id: true, code: true },
      }),
      prisma.product.findMany({
        where: { code: { in: productCodes }, archivedAt: null },
        select: { id: true, code: true, name: true, packing: true, unit: true },
      }),
    ]);

    const clientIdByCode = new Map(clients.map((c) => [c.code, c.id]));
    const productByCode = new Map(products.map((p) => [p.code, p]));

    // One read for every pair in the file, so the loop is one upsert per row
    // and the entries go in as one write at the end. Before this each row
    // opened a transaction with three round trips inside: a 3,000-row sheet
    // was 3,000 transactions and 9,000 statements, all serial.
    const before = new Map(
      (
        await prisma.approvedProduct.findMany({
          where: {
            clientId: { in: [...clientIdByCode.values()] },
            productId: { in: products.map((product) => product.id) },
          },
          select: {
            clientId: true,
            productId: true,
            clientPriceFils: true,
            moq: true,
            packing: true,
            unit: true,
          },
        })
      ).map((row) => [`${row.clientId}:${row.productId}`, row]),
    );
    const events: RangeEventInput[] = [];

    for (const values of rows) {
      const clientId = clientIdByCode.get(values.clientCode);
      const product = productByCode.get(values.productCode);
      if (!clientId || !product) continue;

      const overrides = overridesFor(values, product);
      const data = {
        clientPriceFils: values.clientPriceFils,
        moq: values.moq,
        packing: overrides.packing,
        unit: overrides.unit,
      };

      await prisma.approvedProduct.upsert({
        where: { clientId_productId: { clientId, productId: product.id } },
        create: { clientId, productId: product.id, ...data },
        update: data,
      });

      // The preview already said "unchanged" for rows that match, and those
      // never reach apply(). This catches the rest: an entry per row that
      // moved something, pointing back at the run.
      const existing = before.get(`${clientId}:${product.id}`) ?? null;
      const detail = rangeDiff(existing, {
        clientPriceFils: data.clientPriceFils,
        moq: data.moq ?? null,
        packing: data.packing,
        unit: data.unit,
      });
      if (detail.length > 0) {
        events.push({
          clientId,
          product: { id: product.id, code: product.code, name: product.name },
          change: existing ? "priced" : "approved",
          detail,
          importRunId: runId,
        });
      }
    }

    // One write for the whole file. An import interrupted mid-file leaves the
    // rows written so far without their entries, which is the same partial
    // state an interrupted import has always left behind: the run stays
    // "previewed" and says so.
    await appendRangeEvents(prisma, staff, events);
  },
};

/** Only record packing and unit when they really differ from the product's. */
function overridesFor(
  values: ApprovedValues,
  product: { packing: string; unit: string },
): { packing: string | null; unit: string | null } {
  const packingDiffers =
    Boolean(values.packing) && packingKey(values.packing) !== packingKey(product.packing);
  const unitDiffers = Boolean(values.unit) && values.unit !== product.unit;

  return {
    packing: packingDiffers ? values.packing : null,
    unit: unitDiffers ? values.unit : null,
  };
}

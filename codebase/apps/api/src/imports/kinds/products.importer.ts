import { isSuspiciousPriceChange } from "@app/contracts";
import type { PrismaService } from "../../prisma/prisma.service.js";
import { aed, changed, type Importer, type RowVerdict } from "../importer.js";
import {
  cleanProductName,
  cleanText,
  formatPacking,
  normaliseUnit,
  packingKey,
  parseInteger,
  parsePriceFils,
} from "../normalise.js";

interface ProductValues {
  code: string;
  name: string;
  division: string;
  category: string;
  packing: string;
  unit: string;
  basePriceFils: number;
  moq: number | null;
  status: "active" | "inactive";
}

interface Loaded {
  existing: Map<string, {
    name: string;
    division: string;
    category: string;
    packing: string;
    unit: string;
    basePriceFils: number;
    moq: number | null;
    status: string;
  }>;
  /** Every division in use, lowercased, mapped to its real spelling. */
  divisions: Map<string, string>;
}

/**
 * The Products import: adds new products and updates existing ones, matched
 * on product code.
 *
 * A new category under a known division is created automatically — it is just
 * a text column, so there is nothing to create beyond using it.
 *
 * An unknown *division* still needs attention, which is a deliberate split
 * from the product form. Divisions stopped being a fixed list on 26 Oct 2026
 * and the form creates one by typing it — but there a person is naming a
 * division on purpose, one at a time. A spreadsheet is hundreds of rows with
 * nobody reading them, and one typo would otherwise found "Acme Gourmey", drag
 * forty products into it and add a tab to the catalogue, silently. So the
 * sheet may file products under divisions that exist and the preview names
 * any it does not recognise, which is exactly what the needs-attention bucket
 * is for. Create the division in the form first, then import.
 *
 * Case and spacing are forgiven: a sheet shouting "ACME FROZEN" is filed under
 * Acme Frozen rather than flagged.
 */
export const productsImporter: Importer<ProductValues, Loaded> = {
  kind: "products",

  columns: {
    code: ["Code", "Product code", "Acme product code"],
    name: ["Name", "Product", "Product name", "Description"],
    division: ["Division"],
    category: ["Category"],
    packing: ["Packing", "UOM"],
    unit: ["Unit", "Remarks"],
    basePrice: ["Base price", "Price", "Price as per UOM"],
    moq: ["MOQ", "Minimum order quantity"],
    status: ["Status"],
  },

  required: ["code", "name"],

  template: {
    header: [
      "Code", "Name", "Division", "Category", "Packing",
      "Unit", "Base price", "MOQ", "Status",
    ],
    examples: [
      ["PC-BRB", "BARBECUE SAUCE 1KG", "Acme Gourmet", "Sauces", "12 x 1kg", "case", "48.00", "", "active"],
      ["BAKE0003", "PANTRY CORN FLOUR IN PKT", "Acme Gourmet", "Bakery", "1 x 1kg", "kg", "2.56", "2", "active"],
    ],
  },

  parse(values) {
    const code = cleanText(values.code).toUpperCase();
    const name = cleanProductName(values.name);
    const label = [code, name].filter(Boolean).join(" · ") || "(blank row)";

    if (!code) return { ok: false, reason: "Product code is missing", label };
    if (!name) return { ok: false, reason: "Product name is missing", label };

    // Whether the division *exists* is decided in diff, which can see the
    // catalogue. Here it only has to be present.
    const division = cleanText(values.division);
    if (!division) return { ok: false, reason: "Division is missing", label };

    const basePriceFils = parsePriceFils(values.basePrice);
    if (basePriceFils === null) {
      return { ok: false, reason: "Base price is missing", label };
    }

    const unit = normaliseUnit(values.unit);
    if (!unit) return { ok: false, reason: "Unit is missing", label };

    const category = cleanText(values.category);
    if (!category) return { ok: false, reason: "Category is missing", label };

    const status = cleanText(values.status).toLowerCase() === "inactive"
      ? "inactive"
      : "active";

    return {
      ok: true,
      key: code,
      label,
      values: {
        code,
        name,
        division,
        category,
        packing: formatPacking(values.packing),
        unit,
        basePriceFils,
        moq: parseInteger(values.moq),
        status,
      },
    };
  },

  async load(prisma, rows) {
    const [products, divisions] = await Promise.all([
      prisma.product.findMany({
        where: { code: { in: rows.map((row) => row.code) }, archivedAt: null },
        select: {
          code: true, name: true, division: true, category: true,
          packing: true, unit: true, basePriceFils: true, moq: true, status: true,
        },
      }),
      prisma.product.findMany({
        where: { archivedAt: null },
        distinct: ["division"],
        select: { division: true },
      }),
    ]);

    return {
      existing: new Map(products.map((product) => [product.code, product])),
      divisions: new Map(
        divisions.map((row) => [row.division.toLowerCase(), row.division]),
      ),
    };
  },

  diff(values, loaded): RowVerdict {
    const division = loaded.divisions.get(values.division.toLowerCase());

    if (!division) {
      return {
        verdict: "needsAttention",
        changes: [],
        reason: `Unknown division "${values.division}"`,
      };
    }

    // Filed under the spelling the catalogue already uses, so the preview
    // shows what will actually be written and "ACME FROZEN" is not a change.
    values.division = division;

    const existing = loaded.existing.get(values.code);
    if (!existing) return { verdict: "new", changes: [] };

    const changes = [
      ...changed("Name", existing.name, values.name),
      ...changed("Division", existing.division, values.division),
      ...changed("Category", existing.category, values.category),
      // Packing is compared loosely: "1X1KG" and "1 x 1kg" are the same.
      ...(packingKey(existing.packing) === packingKey(values.packing)
        ? []
        : changed("Packing", existing.packing, values.packing)),
      ...changed("Unit", existing.unit, values.unit),
      ...changed("Base price", aed(existing.basePriceFils), aed(values.basePriceFils)),
      ...changed("MOQ", existing.moq, values.moq),
      ...changed("Status", existing.status, values.status),
    ];

    if (changes.length === 0) return { verdict: "unchanged", changes: [] };

    const warning = isSuspiciousPriceChange(existing.basePriceFils, values.basePriceFils)
      ? `${aed(existing.basePriceFils)} → ${aed(values.basePriceFils)}. Typo?`
      : undefined;

    return { verdict: "updated", changes, ...(warning ? { warning } : {}) };
  },

  async apply(prisma: PrismaService, rows) {
    for (const values of rows) {
      const data = {
        name: values.name,
        division: values.division,
        category: values.category,
        packing: values.packing,
        unit: values.unit,
        basePriceFils: values.basePriceFils,
        moq: values.moq,
        status: values.status,
      };

      await prisma.product.upsert({
        where: { code: values.code },
        create: { code: values.code, ...data },
        update: data,
      });
    }
  },
};

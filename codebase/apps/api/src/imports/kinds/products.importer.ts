import { divisionSchema, isSuspiciousPriceChange, type Division } from "@app/contracts";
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
  division: Division;
  category: string;
  packing: string;
  unit: string;
  basePriceFils: number;
  moq: number | null;
  status: "active" | "inactive";
}

type Loaded = Map<string, {
  name: string;
  division: string;
  category: string;
  packing: string;
  unit: string;
  basePriceFils: number;
  moq: number | null;
  status: string;
}>;

/**
 * The Products import: adds new products and updates existing ones, matched
 * on product code.
 *
 * A new category under a known division is created automatically — it is just
 * a text column, so there is nothing to create beyond using it. An unknown
 * *division* needs attention, because divisions are a fixed list that only
 * decision D1 changes.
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
      ["BAKE0003", "PANTRY CORN FLOUR IN PKT", "Acme Pantry", "Bakery", "1 x 1kg", "kg", "2.56", "2", "active"],
    ],
  },

  parse(values) {
    const code = cleanText(values.code).toUpperCase();
    const name = cleanProductName(values.name);
    const label = [code, name].filter(Boolean).join(" · ") || "(blank row)";

    if (!code) return { ok: false, reason: "Product code is missing", label };
    if (!name) return { ok: false, reason: "Product name is missing", label };

    const division = divisionSchema.safeParse(cleanText(values.division));
    if (!division.success) {
      return {
        ok: false,
        reason: `Unknown division "${cleanText(values.division)}"`,
        label,
      };
    }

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
        division: division.data,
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
    const products = await prisma.product.findMany({
      where: { code: { in: rows.map((row) => row.code) }, archivedAt: null },
      select: {
        code: true, name: true, division: true, category: true,
        packing: true, unit: true, basePriceFils: true, moq: true, status: true,
      },
    });

    return new Map(products.map((product) => [product.code, product]));
  },

  diff(values, loaded): RowVerdict {
    const existing = loaded.get(values.code);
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

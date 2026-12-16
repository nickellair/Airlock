import { describe, expect, it } from "vitest";
import {
  cleanProductName,
  cleanText,
  formatPacking,
  headerKey,
  normaliseUnit,
  packingKey,
  parseInteger,
  parseMoq,
  parsePriceFils,
} from "./normalise.js";

/**
 * The cases here are the awkward values the sample price sheet
 * (scripts/data/CUSTOMER SAMPLE.xlsx, generated synthetic data) is built to
 * contain.
 */
describe("cleanText", () => {
  it("collapses whitespace and trims", () => {
    expect(cleanText("  PRICE AS PER UOM  ")).toBe("PRICE AS PER UOM");
    expect(cleanText("a\n\tb")).toBe("a b");
  });

  it("reads anything that is not a primitive as empty", () => {
    expect(cleanText(null)).toBe("");
    expect(cleanText({ error: "#N/A" })).toBe("");
    expect(cleanText(2.5)).toBe("2.5");
  });
});

describe("cleanProductName", () => {
  it("strips the source markers Acme's sheets carry", () => {
    expect(cleanProductName("#NA BAKING POWDER AMERICAN GOURMET")).toBe(
      "BAKING POWDER AMERICAN GOURMET",
    );
    expect(cleanProductName("#$ GARDO UNSALTED BUTTER BLOCK 25KG")).toBe(
      "GARDO UNSALTED BUTTER BLOCK 25KG",
    );
    expect(cleanProductName("PANTRY CORN FLOUR IN PKT")).toBe("PANTRY CORN FLOUR IN PKT");
  });
});

describe("packing", () => {
  it("formats for display", () => {
    expect(formatPacking("1X1KG")).toBe("1 x 1kg");
    expect(formatPacking("48X100GM")).toBe("48 x 100g");
    expect(formatPacking("12X1LTR")).toBe("12 x 1L");
  });

  /** The spec's "1x20kg = 1 x 20kg" is a comparison rule, not a format rule. */
  it("compares the same packing written three ways as equal", () => {
    expect(packingKey("1X20KG")).toBe(packingKey("1 x 20kg"));
    expect(packingKey("1 × 20 KG")).toBe(packingKey("1x20kg"));
    expect(packingKey("1X20KG")).not.toBe(packingKey("2X20KG"));
  });
});

describe("units and minimums", () => {
  it("maps Acme's REMARKS values to unit names", () => {
    expect(normaliseUnit("PC")).toBe("piece");
    expect(normaliseUnit("CARTON")).toBe("case");
    expect(normaliseUnit("BLOCK")).toBe("block");
  });

  it("treats a minimum note in the unit column as pieces", () => {
    expect(normaliseUnit("MINIMUM 10PC")).toBe("piece");
    expect(parseMoq("MINIMUM 10PC")).toBe(10);
    expect(parseMoq("PC")).toBeUndefined();
    // A minimum of one is not a minimum.
    expect(parseMoq("MINIMUM 1PC")).toBeUndefined();
  });
});

describe("parsePriceFils", () => {
  it("rounds Acme's long decimals to whole fils", () => {
    expect(parsePriceFils("2.5646551724137931")).toBe(256);
    expect(parsePriceFils("288.84210526315792")).toBe(28_884);
    expect(parsePriceFils(97.28)).toBe(9_728);
  });

  it("accepts a price written with AED or thousands separators", () => {
    expect(parsePriceFils("AED 172.00")).toBe(17_200);
    expect(parsePriceFils("1,250.5")).toBe(125_050);
  });

  /** Null, never zero: a blank price must make the row need attention. */
  it("refuses a cell that is not a price", () => {
    expect(parsePriceFils("")).toBeNull();
    expect(parsePriceFils("   ")).toBeNull();
    expect(parsePriceFils("n/a")).toBeNull();
    expect(parsePriceFils("-5")).toBeNull();
  });
});

describe("parseInteger", () => {
  it("reads a whole number or nothing", () => {
    expect(parseInteger("10")).toBe(10);
    expect(parseInteger(" 10 pcs ")).toBe(10);
    expect(parseInteger("")).toBeNull();
    expect(parseInteger("abc")).toBeNull();
  });
});

describe("headerKey", () => {
  /** Acme's own file heads one tab's code column differently from the next. */
  it("matches header spellings that differ by case, spaces and punctuation", () => {
    expect(headerKey("PRICE AS PER UOM  ")).toBe(headerKey("price as per uom"));
    expect(headerKey("ACME PRODUCT CODE")).toBe("acmeproductcode");
    expect(headerKey("Client code")).toBe(headerKey("CLIENT_CODE"));
  });
});

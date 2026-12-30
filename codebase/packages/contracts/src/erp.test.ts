import { describe, expect, it } from "vitest";
import { ERP_LINE_HEADER, erpLinesTsv, erpOrderLines, erpUnitCode } from "./erp.js";
import type { OrderLine } from "./order.js";

const lines: OrderLine[] = [
  {
    productId: "P-CANN0136",
    name: "PANTRY COCONUT MILK 400ML",
    code: "CANN0136",
    brand: "Pantry",
    packing: "24 x 400ml",
    unit: "case",
    quantity: 1,
    unitPriceFils: 4928,
  },
  {
    productId: "P-BAK0001",
    name: "PANTRY CORN FLOUR IN PKT 1KG",
    code: "BAK0001",
    brand: "Pantry",
    packing: "1 x 1kg",
    unit: "kg",
    quantity: 10,
    unitPriceFils: 3500,
  },
];

describe("ERP sales lines", () => {
  it("writes our units as Acme's ERP codes and leaves real codes alone", () => {
    expect(erpUnitCode("case")).toBe("CTN");
    expect(erpUnitCode("carton")).toBe("CTN");
    expect(erpUnitCode("piece")).toBe("PCS");
    expect(erpUnitCode("kg")).toBe("KG");
    expect(erpUnitCode("bag")).toBe("BAG");
  });

  it("maps a line to Acme's six columns with the price in AED", () => {
    expect(erpOrderLines({ lines })[0]).toEqual({
      type: "item",
      itemNo: "CANN0136",
      description: "PANTRY COCONUT MILK 400ML",
      unitOfMeasure: "CTN",
      quantity: 1,
      unitPrice: "49.28",
    });
  });

  it("produces one tab-separated row per line under the header", () => {
    const [header, first, second, ...rest] = erpLinesTsv({ lines }).split("\n");

    expect(header).toBe(ERP_LINE_HEADER.join("\t"));
    expect(first).toBe("item\tCANN0136\tPANTRY COCONUT MILK 400ML\tCTN\t1\t49.28");
    expect(second).toBe("item\tBAK0001\tPANTRY CORN FLOUR IN PKT 1KG\tKG\t10\t35.00");
    expect(rest).toEqual([]);
  });

  it("keeps a row on one line whatever the description carries", () => {
    const odd = { ...lines[0]!, name: "ODD\tNAME\nWITH BREAKS" };
    const [, row] = erpLinesTsv({ lines: [odd] }).split("\n");

    expect(row).toBe("item\tCANN0136\tODD NAME WITH BREAKS\tCTN\t1\t49.28");
  });
});

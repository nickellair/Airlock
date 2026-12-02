import type { Order, OrderLine } from "./order.js";

/**
 * An order's lines in the shape Acme's ERP takes a sales line, for Copy order details
 * in the admin's order panel (decision log, 27 Nov 2026 D6).
 *
 * Acme showed us the layout as a spreadsheet row: Type, Item No., Item
 * Description, Unit of Measure, Quantity, Unit Price. It lives in the
 * contract rather than in the admin so the orders export can adopt the same
 * columns the day the layout is agreed with ERP Lead (9 Sep 2026 D2), and the
 * two can never drift apart.
 */

/**
 * Our normalised units, as Acme's ERP spells them.
 *
 * The products import turns Acme's REMARKS column into lower-case words ("case",
 * "piece", "kg"), which read well in the app and mean nothing to the ERP.
 * This is the way back. Anything not listed is upper-cased as it is, which is
 * right for the units that are already codes (KG, BAG, TIN) and a visible
 * oddity rather than a silent blank for anything new. The full list of codes
 * is still to be confirmed with Acme.
 */
export const ERP_UNIT_CODES: Readonly<Record<string, string>> = {
  case: "CTN",
  carton: "CTN",
  ctn: "CTN",
  piece: "PCS",
  pieces: "PCS",
  pc: "PCS",
  pcs: "PCS",
};

export function erpUnitCode(unit: string): string {
  const key = unit.trim().toLowerCase();
  return ERP_UNIT_CODES[key] ?? key.toUpperCase();
}

export interface ErpOrderLine {
  /** Always "item": Acme's sheet has a Type column and every row of ours is one. */
  type: "item";
  /** Acme's product code, e.g. CANN0136. */
  itemNo: string;
  description: string;
  /** The ERP's unit code, e.g. CTN. */
  unitOfMeasure: string;
  quantity: number;
  /** In AED with two decimals, as text, so a paste does not lose "49.20". */
  unitPrice: string;
}

export const ERP_LINE_HEADER = [
  "Type",
  "Item No.",
  "Item Description",
  "Unit of Measure",
  "Quantity",
  "Unit Price",
] as const;

/** 4928 fils -> "49.28". No thousands separator: it is going into a cell. */
export function erpPrice(fils: number): string {
  return (fils / 100).toFixed(2);
}

export function erpOrderLine(line: OrderLine): ErpOrderLine {
  return {
    type: "item",
    itemNo: line.code ?? "",
    description: line.name,
    unitOfMeasure: erpUnitCode(line.unit),
    quantity: line.quantity,
    unitPrice: erpPrice(line.unitPriceFils),
  };
}

/** The standing lines of an order, one ERP row each, in order. */
export function erpOrderLines(order: Pick<Order, "lines">): ErpOrderLine[] {
  return order.lines.map(erpOrderLine);
}

/**
 * Header and rows, tab-separated, one row per line.
 *
 * Tabs rather than commas because the destination is a spreadsheet or an
 * ERP grid, both of which split a paste on tabs and neither of which needs
 * quoting then. A description that somehow carried a tab or a newline would
 * break a row, so both are flattened to a space.
 */
export function erpLinesTsv(order: Pick<Order, "lines">): string {
  const cell = (value: string | number) => String(value).replace(/[\t\r\n]+/g, " ");
  const rows = erpOrderLines(order).map((line) =>
    [
      line.type,
      line.itemNo,
      line.description,
      line.unitOfMeasure,
      line.quantity,
      line.unitPrice,
    ]
      .map(cell)
      .join("\t"),
  );

  return [ERP_LINE_HEADER.join("\t"), ...rows].join("\n");
}

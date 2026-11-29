import type { Order } from "@app/contracts";

/** What the acknowledge step's quantity editor needs to know about a line. */
export interface RevisableLine {
  position: number;
  name: string;
  unit: string;
  quantity: number;
  unitPriceFils: number;
}

/**
 * The order's standing lines, as the next-step form takes them.
 *
 * `position` is what a revision names a line by. It is optional in the
 * contract only so orders written before the field existed still parse; the
 * index is the same number for those, because position is assigned by index
 * at placement. Shared by the order panel and the next-step dialog so the two
 * cannot disagree about it.
 */
export function revisableLines(order: Order): RevisableLine[] {
  return order.lines.map((line, index) => ({
    position: line.position ?? index,
    name: line.name,
    unit: line.unit,
    quantity: line.quantity,
    unitPriceFils: line.unitPriceFils,
  }));
}

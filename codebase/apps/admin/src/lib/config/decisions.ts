/**
 * Product decisions from wiki/decision-log that are still open, isolated here
 * so flipping one is a located edit rather than a hunt through the UI.
 *
 * Decisions already settled are applied directly in the code and are NOT here:
 *   D6 (agreed, 9 Sep) picklist numbers are gone entirely: no fields, columns
 *       or display. Invoice numbers went with them and came back on 27 Nov
 *       2026 as an Acme-internal number typed when delivering, with a shipment
 *       number typed when dispatching. Neither is shown to clients.
 *   D3 (agreed) only an Administrator may add, edit or remove an address.
 *   D7 (agreed) the order flow keeps all four statuses. Acme asked to collapse
 *       it to Placed and Delivered; it was settled the other way, because
 *       acknowledging is where Acme decides what it can supply and therefore
 *       where an order revision lives.
 */

/**
 * D1 — Acme asked to remove the Acme Pantry division, probably folding its products
 * under Acme Gourmet as a brand. Unresolved: 206 of 223 of their real client
 * products are Pantry. Until it is settled, all three divisions stand.
 */
export const DIVISIONS = ["Acme Frozen", "Acme Gourmet", "Acme Pantry"] as const;
export type DivisionName = (typeof DIVISIONS)[number];

/**
 * D5 — Acme asked for the SO number to be system-generated rather than typed by
 * staff. Unresolved: whether "system" means airlock or their ERP. Until
 * then, acknowledging an order asks staff for it.
 */
export const SO_NUMBER_IS_STAFF_ENTERED = true;

/**
 * Product decisions from wiki/decision-log that are still open, isolated here
 * so flipping one is a located edit rather than a hunt through the UI.
 *
 * Decisions already settled are applied directly in the code and are NOT here:
 *   D6 (agreed, 9 Sep) picklist numbers are gone entirely: no fields, columns
 *       or display. Invoice numbers went with them, came back on 27 Nov 2026
 *       as an Acme-internal number typed when delivering, and were removed
 *       again on 14 Dec 2026, which made Mark as delivered one click. A
 *       shipment number briefly came with them and was removed on 10 Dec
 *       2026 together with the Dispatched step.
 *   D3 (agreed) only an Administrator may add, edit or remove an address.
 *   D7 (agreed) the order flow is Placed, Acknowledged, Delivered. Acme first
 *       asked to collapse it to Placed and Delivered, which was refused
 *       because acknowledging is where an order revision lives; on 10 Dec
 *       2026 Acme dropped only Dispatched, which keeps that step.
 *   D1 (agreed, 11 Dec 2026) two divisions, Acme Frozen and Acme Gourmet. Acme
 *       Pantry's products moved to Acme Gourmet. Divisions are read from the
 *       products, so nothing here lists them.
 */

/**
 * D5 — Acme asked for the SO number to be system-generated rather than typed by
 * staff. Unresolved: whether "system" means airlock or their ERP. Until
 * then, acknowledging an order asks staff for it.
 */
export const SO_NUMBER_IS_STAFF_ENTERED = true;

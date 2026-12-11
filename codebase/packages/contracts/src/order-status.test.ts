import { describe, expect, it } from "vitest";
import { orderStatusSchema } from "./order.js";
import {
  ORDER_STATUS_FLOW,
  REFERENCE_NUMBERS,
  STATUSES_AWAITING_ACTION,
  hasReached,
  isFinalStatus,
  nextStep,
  statusAfter,
  statusLabel,
  statusSetBy,
} from "./order-status.js";
import { orderEventKindSchema } from "./order.js";

/**
 * The flow moved here from the admin app because the API enforces the same
 * transitions. These tests are the guard on decision D7: collapsing the
 * statuses should mean editing one array, and anything that hardcodes a status
 * elsewhere will fail here first.
 */
describe("order status flow", () => {
  it("covers exactly the statuses the contract defines, in order", () => {
    expect(ORDER_STATUS_FLOW.map((step) => step.id)).toEqual(
      orderStatusSchema.options,
    );
  });

  it("uses the wiki's exact wording", () => {
    expect(ORDER_STATUS_FLOW.map((step) => step.label)).toEqual([
      "Placed",
      "Acknowledged",
      "Delivered",
    ]);
  });

  it("asks for one reference number at each step after Placed", () => {
    expect(nextStep("placed")?.asks).toEqual(["soNumber"]);
    // 27 Nov 2026 D2: an invoice number to deliver. Picklists stay gone
    // (9 Sep 2026 D6), and the shipment number went with Dispatched
    // (10 Dec 2026 D2).
    expect(nextStep("acknowledged")?.asks).toEqual(["invoiceNumber"]);
  });

  it("knows no shipment number, which was removed with Dispatched", () => {
    expect(Object.keys(REFERENCE_NUMBERS)).toEqual(["soNumber", "invoiceNumber"]);
    expect(orderEventKindSchema.safeParse("shipmentNumber").success).toBe(false);
  });

  it("describes every number a step can ask for", () => {
    for (const step of ORDER_STATUS_FLOW) {
      for (const key of step.next?.asks ?? []) {
        expect(REFERENCE_NUMBERS[key].label).toBeTruthy();
        expect(REFERENCE_NUMBERS[key].schema.safeParse("").success).toBe(false);
      }
    }
  });

  it("has a history kind for correcting each reference number", () => {
    for (const key of Object.keys(REFERENCE_NUMBERS)) {
      expect(orderEventKindSchema.safeParse(key).success).toBe(true);
    }
  });

  it("knows which status fills each number, and when it has been reached", () => {
    expect(statusSetBy("soNumber")).toBe("acknowledged");
    expect(statusSetBy("invoiceNumber")).toBe("delivered");
    expect(hasReached("delivered", "acknowledged")).toBe(true);
    expect(hasReached("acknowledged", "acknowledged")).toBe(true);
    expect(hasReached("placed", "acknowledged")).toBe(false);
  });

  it("advances one step at a time and stops at delivered", () => {
    expect(statusAfter("placed")).toBe("acknowledged");
    expect(statusAfter("acknowledged")).toBe("delivered");
    expect(statusAfter("delivered")).toBeNull();
    expect(nextStep("delivered")).toBeNull();
  });

  it("knows which statuses are final", () => {
    expect(isFinalStatus("delivered")).toBe(true);
    expect(isFinalStatus("placed")).toBe(false);
  });

  it("derives the awaiting-action list rather than hardcoding it", () => {
    // The sidebar badge and dashboard card read this. Derived from the flow so
    // D7 cannot leave a stale literal behind.
    expect(STATUSES_AWAITING_ACTION).toEqual(["placed", "acknowledged"]);
    expect(STATUSES_AWAITING_ACTION).not.toContain("delivered");
  });

  it("labels every status the schema allows", () => {
    for (const status of orderStatusSchema.options) {
      expect(statusLabel(status)).toBeTruthy();
    }
  });
});

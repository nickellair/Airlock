import { describe, expect, it } from "vitest";
import { orderStatusSchema } from "./order.js";
import {
  ORDER_STATUS_FLOW,
  STATUSES_AWAITING_ACTION,
  isFinalStatus,
  nextStep,
  statusAfter,
  statusLabel,
} from "./order-status.js";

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
      "Dispatched",
      "Delivered",
    ]);
  });

  it("asks for an SO number only when acknowledging", () => {
    expect(nextStep("placed")?.asks).toEqual(["soNumber"]);
    // Decision D6 removed picklist and invoice numbers, so dispatching asks
    // for nothing even though the older spec text says otherwise.
    expect(nextStep("acknowledged")?.asks).toEqual([]);
    expect(nextStep("dispatched")?.asks).toEqual([]);
  });

  it("advances one step at a time and stops at delivered", () => {
    expect(statusAfter("placed")).toBe("acknowledged");
    expect(statusAfter("acknowledged")).toBe("dispatched");
    expect(statusAfter("dispatched")).toBe("delivered");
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
    expect(STATUSES_AWAITING_ACTION).toEqual([
      "placed",
      "acknowledged",
      "dispatched",
    ]);
    expect(STATUSES_AWAITING_ACTION).not.toContain("delivered");
  });

  it("labels every status the schema allows", () => {
    for (const status of orderStatusSchema.options) {
      expect(statusLabel(status)).toBeTruthy();
    }
  });
});

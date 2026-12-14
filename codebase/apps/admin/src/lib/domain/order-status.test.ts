import { describe, expect, it } from "vitest";
import { orderStatusSchema } from "@app/contracts";
import {
  ORDER_STATUS_FLOW,
  nextStep,
  statusAfter,
  statusLabel,
} from "./order-status";

describe("order status flow", () => {
  it("covers exactly the statuses the contract defines", () => {
    expect(ORDER_STATUS_FLOW.map((step) => step.id)).toEqual(
      orderStatusSchema.options,
    );
  });

  it("uses the wiki's exact wording, not the prototype's", () => {
    // The prototype displayed "Requested" and "Confirmed", which the product
    // spec forbids: these names are used everywhere. Three since Acme dropped
    // Dispatched (decision log, 10 Dec 2026).
    expect(ORDER_STATUS_FLOW.map((step) => step.label)).toEqual([
      "Placed",
      "Acknowledged",
      "Delivered",
    ]);
  });

  it("asks for the SO number to acknowledge and nothing to deliver", () => {
    expect(nextStep("placed")?.asks).toEqual(["soNumber"]);
    // One click since 14 Dec 2026 D2. Picklist, shipment and invoice numbers
    // are all gone (9 Sep D6, 10 Dec D2, 14 Dec D1).
    expect(nextStep("acknowledged")?.asks).toEqual([]);
  });

  it("ends at delivered", () => {
    expect(nextStep("delivered")).toBeNull();
    expect(statusAfter("delivered")).toBeNull();
  });

  it("advances one step at a time", () => {
    expect(statusAfter("placed")).toBe("acknowledged");
    expect(statusAfter("acknowledged")).toBe("delivered");
  });

  it("labels every status", () => {
    for (const status of orderStatusSchema.options) {
      expect(statusLabel(status)).toBeTruthy();
    }
  });
});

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
    // spec forbids: these four names are used everywhere.
    expect(ORDER_STATUS_FLOW.map((step) => step.label)).toEqual([
      "Placed",
      "Acknowledged",
      "Dispatched",
      "Delivered",
    ]);
  });

  it("asks for one reference number at each step after Placed", () => {
    expect(nextStep("placed")?.asks).toEqual(["soNumber"]);
    // 27 Nov 2026: a shipment number to dispatch, an invoice number to
    // deliver. Picklists stay gone (9 Sep 2026 D6).
    expect(nextStep("acknowledged")?.asks).toEqual(["shipmentNumber"]);
    expect(nextStep("dispatched")?.asks).toEqual(["invoiceNumber"]);
  });

  it("ends at delivered", () => {
    expect(nextStep("delivered")).toBeNull();
    expect(statusAfter("delivered")).toBeNull();
  });

  it("advances one step at a time", () => {
    expect(statusAfter("placed")).toBe("acknowledged");
    expect(statusAfter("acknowledged")).toBe("dispatched");
    expect(statusAfter("dispatched")).toBe("delivered");
  });

  it("labels every status", () => {
    for (const status of orderStatusSchema.options) {
      expect(statusLabel(status)).toBeTruthy();
    }
  });
});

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

  it("asks for an SO number only when acknowledging", () => {
    expect(nextStep("placed")?.asks).toEqual(["soNumber"]);
    // Decision D6 removed picklist and invoice numbers, so dispatching asks
    // for nothing even though the older spec text says otherwise.
    expect(nextStep("acknowledged")?.asks).toEqual([]);
    expect(nextStep("dispatched")?.asks).toEqual([]);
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

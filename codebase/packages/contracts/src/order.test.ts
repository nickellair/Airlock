import { describe, expect, it } from "vitest";
import { orderReferenceSchema, orderStatusSchema } from "./order.js";

describe("order contract", () => {
  it("accepts a well-formed reference", () => {
    expect(orderReferenceSchema.parse("AC-841205")).toBe("AC-841205");
  });

  it("rejects a malformed reference", () => {
    expect(() => orderReferenceSchema.parse("841205")).toThrow();
  });

  it("knows the four statuses the wiki defines", () => {
    expect(orderStatusSchema.options).toHaveLength(4);
  });
});

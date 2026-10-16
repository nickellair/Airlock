import { describe, expect, it } from "vitest";
import { uniqueConstraintFields } from "./prisma-error.js";

/**
 * The adapter case is the one that matters: it is what actually happens at
 * runtime, and when it was unhandled every conflict still returned a 409 —
 * just a vaguer one — so nothing failed loudly.
 */
describe("uniqueConstraintFields", () => {
  it("reads the documented target array", () => {
    expect(
      uniqueConstraintFields({ code: "P2002", meta: { target: ["email"] } }),
    ).toEqual(["email"]);
  });

  it("reads the constraint name the pg driver adapter reports instead", () => {
    expect(
      uniqueConstraintFields({
        code: "P2002",
        meta: {
          driverAdapterError: {
            cause: { table: "Product", constraint: { index: "Product_code_key" } },
          },
        },
      }),
    ).toEqual(["code"]);
  });

  it("reads a composite constraint", () => {
    expect(
      uniqueConstraintFields({
        code: "P2002",
        meta: {
          driverAdapterError: {
            cause: {
              table: "Address",
              constraint: { index: "Address_clientId_label_key" },
            },
          },
        },
      }),
    ).toEqual(["clientId", "label"]);
  });

  it("says nothing for errors that are not unique violations", () => {
    expect(uniqueConstraintFields({ code: "P2025" })).toBeNull();
    expect(uniqueConstraintFields(new Error("boom"))).toBeNull();
  });

  /** A unique violation it cannot describe is still a unique violation. */
  it("returns an empty list rather than null when the fields are unreadable", () => {
    expect(uniqueConstraintFields({ code: "P2002", meta: {} })).toEqual([]);
  });
});

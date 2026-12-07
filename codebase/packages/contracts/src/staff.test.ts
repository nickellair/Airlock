import { describe, expect, it } from "vitest";
import { canAccessDivision, staffSchema } from "./staff.js";
import { staffInputSchema } from "./staff-write.js";

describe("division access", () => {
  it("opens every division, including ones added later, when access is null", () => {
    expect(canAccessDivision(null, "Acme Gourmet")).toBe(true);
    expect(canAccessDivision(null, "Acme Chilled")).toBe(true);
  });

  it("opens only the named divisions otherwise", () => {
    expect(canAccessDivision(["Acme Gourmet"], "Acme Gourmet")).toBe(true);
    expect(canAccessDivision(["Acme Gourmet"], "Acme Pantry")).toBe(false);
  });

  it("ignores case and spacing, as product writes do", () => {
    expect(canAccessDivision(["Acme Gourmet"], " acme gourmet ")).toBe(true);
  });

  it("defaults an account with no stored access to every division", () => {
    const staff = staffSchema.parse({
      id: "s1",
      name: "Sam",
      email: "sam@example.invalid",
      role: "Sales",
    });
    expect(staff.divisions).toBeNull();
  });

  it("refuses an edit that names no division at all", () => {
    const base = {
      name: "Sam",
      email: "sam@example.invalid",
      role: "Sales",
      permissions: [],
    };
    expect(staffInputSchema.safeParse({ ...base, divisions: [] }).success).toBe(false);
    expect(staffInputSchema.safeParse({ ...base, divisions: null }).success).toBe(true);
    expect(staffInputSchema.safeParse({ ...base, divisions: ["Acme Gourmet"] }).success).toBe(true);
  });
});

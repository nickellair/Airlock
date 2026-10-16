import { ForbiddenException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import {
  can,
  requireAddressAdministrator,
  requirePermission,
  type StaffContext,
} from "./staff-context.js";

const sales: StaffContext = {
  staffId: "s1",
  name: "Alex Morgan",
  role: "Sales",
  permissions: ["manageClients", "managePricing", "viewOrders"],
};

const administrator: StaffContext = {
  ...sales,
  name: "Sam Carter",
  role: "Administrator",
};

describe("staff permissions", () => {
  it("reads the switches, not the role", () => {
    expect(can(sales, "managePricing")).toBe(true);
    expect(can(sales, "manageUsers")).toBe(false);
  });

  it("refuses a missing switch with a 403", () => {
    expect(() => requirePermission(sales, "manageUsers")).toThrow(ForbiddenException);
    expect(() => requirePermission(sales, "managePricing")).not.toThrow();
  });

  it("limits address changes to an Administrator, per decision D3", () => {
    expect(() => requireAddressAdministrator(administrator)).not.toThrow();
    expect(() => requireAddressAdministrator(sales)).toThrow(ForbiddenException);
  });
});

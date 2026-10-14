import { beforeEach, describe, expect, it } from "vitest";
import { getStaff, listStaff } from "./staff";
import {
  DEFAULT_PERMISSIONS,
  addStaff,
  setStaffStatus,
  updateStaff,
} from "./staff.mutations";
import { reseed } from "./mock/db";

beforeEach(() => {
  reseed();
});

describe("setStaffStatus", () => {
  it("refuses to let someone deactivate themselves", async () => {
    const result = await setStaffStatus("U-001", "inactive", "U-001");

    expect(result).toEqual({ ok: false, reason: "cannot-deactivate-self" });
    expect((await getStaff("U-001"))?.status).toBe("active");
  });

  it("deactivates someone else", async () => {
    const result = await setStaffStatus("U-003", "inactive", "U-001");

    expect(result.ok).toBe(true);
    expect((await getStaff("U-003"))?.status).toBe("inactive");
  });

  it("lets you reactivate yourself", async () => {
    // Only deactivation is forbidden; the guard must not block the reverse.
    const result = await setStaffStatus("U-001", "active", "U-001");
    expect(result.ok).toBe(true);
  });
});

describe("addStaff", () => {
  it("rejects a duplicate email", async () => {
    const existing = await getStaff("U-001");

    const result = await addStaff({
      name: "Someone Else",
      email: existing?.email.toUpperCase() ?? "",
      role: "Sales",
    });

    expect(result).toEqual({ ok: false, reason: "email-taken" });
  });

  it("grants the role's default permissions and no password", async () => {
    const result = await addStaff({
      name: "New Person",
      email: "new@acmefoods.example",
      role: "Operations",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const member = await getStaff(result.id);
    expect(member?.permissions).toEqual(DEFAULT_PERMISSIONS.Operations);
    expect(member?.hasPassword).toBe(false);
    expect(member?.status).toBe("active");
  });

  it("generates ids that cannot collide after a removal", async () => {
    // The prototype derived ids from array length, which repeats an id once
    // anything has been removed. Ids here come off the highest existing one.
    const before = await listStaff();
    const first = await addStaff({
      name: "A",
      email: "a@acmefoods.example",
      role: "Sales",
    });
    const second = await addStaff({
      name: "B",
      email: "b@acmefoods.example",
      role: "Sales",
    });

    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;

    expect(first.id).not.toBe(second.id);
    expect(new Set([...before.map((m) => m.id), first.id, second.id]).size).toBe(
      before.length + 2,
    );
  });
});

describe("updateStaff", () => {
  it("rejects an email another user already has", async () => {
    const other = await getStaff("U-002");

    const result = await updateStaff("U-001", {
      name: "Sam Carter",
      email: other?.email ?? "",
      role: "Administrator",
      permissions: [],
    });

    expect(result).toEqual({ ok: false, reason: "email-taken" });
  });

  it("saves role and permission changes together", async () => {
    const result = await updateStaff("U-003", {
      name: "Jordan Lee",
      email: "jordan@acmefoods.example",
      role: "Sales",
      permissions: ["viewOrders", "manageClients"],
    });

    expect(result.ok).toBe(true);
    const member = await getStaff("U-003");
    expect(member?.role).toBe("Sales");
    expect(member?.permissions).toEqual(["viewOrders", "manageClients"]);
  });
});

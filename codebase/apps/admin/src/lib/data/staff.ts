import type { Staff } from "@app/contracts";
import { db } from "./mock/db";
import type { StaffRow } from "./view-models";

/** Acme's own staff accounts. */

function toRow(member: Staff): StaffRow {
  return {
    id: member.id,
    name: member.name,
    email: member.email,
    role: member.role,
    status: member.status,
    lastSignInAt: member.lastSignInAt,
    permissionCount: member.permissions.length,
  };
}

export async function listStaff(): Promise<StaffRow[]> {
  return db.staff
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(toRow);
}

export async function getStaff(staffId: string): Promise<Staff | null> {
  return db.staff.find((member) => member.id === staffId) ?? null;
}

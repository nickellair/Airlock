import { Injectable } from "@nestjs/common";
import type { Permission, Role, Staff, StaffRow, StaffStatus } from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";
import { divisionAccessOf } from "../common/staff/division-access.js";

const ROW = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  lastSignInAt: true,
  permissions: true,
  allDivisions: true,
  divisions: true,
  passwordSetAt: true,
  invitedAt: true,
} as const;

type Row = {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  lastSignInAt: Date | null;
  permissions: string[];
  allDivisions: boolean;
  divisions: string[];
  passwordSetAt: Date | null;
  invitedAt: Date | null;
};

/**
 * Acme's own staff accounts.
 *
 * `hasPassword` is derived rather than stored: the column is `passwordSetAt`,
 * because when a password was set is worth knowing and a boolean is not. This
 * is the one deliberately lossy direction between the schema and the contract.
 */
@Injectable()
export class StaffRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<StaffRow[]> {
    const rows = await this.prisma.staff.findMany({
      orderBy: { name: "asc" },
      select: ROW,
    });

    return rows.map(toStaffRow);
  }

  /** Every division a product is filed under, in alphabetical order. */
  async divisions(): Promise<string[]> {
    const rows = await this.prisma.product.findMany({
      where: { archivedAt: null },
      distinct: ["division"],
      select: { division: true },
      orderBy: { division: "asc" },
    });

    return rows.map((row) => row.division);
  }

  async get(staffId: string): Promise<Staff | null> {
    const row = await this.prisma.staff.findUnique({
      where: { id: staffId },
      select: ROW,
    });

    return row ? toStaff(row) : null;
  }
}

export function toStaffRow(row: Row): StaffRow {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role as Role,
    status: row.status as StaffStatus,
    ...(row.lastSignInAt ? { lastSignInAt: row.lastSignInAt.toISOString() } : {}),
    permissionCount: row.permissions.length,
  };
}

export function toStaff(row: Row): Staff {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role as Role,
    permissions: row.permissions as Permission[],
    divisions: divisionAccessOf(row),
    status: row.status as StaffStatus,
    hasPassword: row.passwordSetAt !== null,
    ...(row.lastSignInAt ? { lastSignInAt: row.lastSignInAt.toISOString() } : {}),
    ...(row.invitedAt ? { invitedAt: row.invitedAt.toISOString() } : {}),
  };
}

export { ROW as STAFF_SELECT };

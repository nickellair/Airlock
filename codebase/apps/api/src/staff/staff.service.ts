import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import {
  DEFAULT_PERMISSIONS,
  type NewStaffInput,
  type Permission,
  type StaffInput,
  type StaffStatus,
} from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";

/**
 * Staff account writes.
 *
 * Accounts are deactivated, never deleted: `OrderEvent.byStaffId` is
 * `SetNull` with the name frozen beside it, so history still reads
 * "Acknowledged by Sam" — but only because the row is still there to have
 * been nulled out of, rather than cascading.
 */
@Injectable()
export class StaffService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: NewStaffInput): Promise<{ id: string }> {
    return this.prisma.staff.create({
      data: {
        ...input,
        // A new account starts on its role's defaults. It is given no
        // password: the sign-in code is the only way in until they set one.
        permissions: DEFAULT_PERMISSIONS[input.role],
        status: "active",
      },
      select: { id: true },
    });
  }

  /**
   * Edit an account, switches included.
   *
   * Changing the role does not reset the switches. They were set deliberately
   * and silently overwriting them on an unrelated edit is how someone loses
   * access without anyone touching their permissions.
   */
  async update(staffId: string, input: StaffInput): Promise<{ id: string }> {
    await this.require(staffId);

    return this.prisma.staff.update({
      where: { id: staffId },
      data: {
        name: input.name,
        email: input.email,
        role: input.role,
        permissions: input.permissions as Permission[],
      },
      select: { id: true },
    });
  }

  /**
   * Activate or deactivate an account.
   *
   * Nobody may deactivate themselves. The spec says so, the UI hides it, and
   * it is enforced here too — a stale page must not be able to lock the last
   * Administrator out of the panel.
   */
  async setStatus(
    staffId: string,
    status: StaffStatus,
    actingStaffId: string,
  ): Promise<{ id: string; status: StaffStatus }> {
    if (status === "inactive" && staffId === actingStaffId) {
      throw new ConflictException({
        code: "conflict",
        message: "You cannot deactivate your own account.",
      });
    }

    await this.require(staffId);

    const staff = await this.prisma.staff.update({
      where: { id: staffId },
      data: { status },
      select: { id: true, status: true },
    });

    return { id: staff.id, status: staff.status };
  }

  private async require(staffId: string): Promise<void> {
    const staff = await this.prisma.staff.findUnique({
      where: { id: staffId },
      select: { id: true },
    });

    if (!staff) {
      throw new NotFoundException({
        code: "not_found",
        message: "No such staff member.",
      });
    }
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from "@nestjs/common";
import {
  MAY_MANAGE_PASSWORDS,
  newStaffSchema,
  resetPasswordSchema,
  staffInputSchema,
  staffStatusInputSchema,
  type NewStaffInput,
  type ResetPasswordInput,
  type StaffInput,
  type StaffStatusInput,
} from "@app/contracts";
import {
  ActingStaff,
  requirePermission,
  requireRoleIn,
} from "../common/staff/staff-context.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { StaffGuard } from "../auth/session.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { StaffRepository } from "./staff.repository.js";
import { StaffService } from "./staff.service.js";

/**
 * Acme's own staff.
 *
 * Everything here needs `manageUsers` except `/staff/me`, which is how a
 * client learns who it is signed in as. That route is the seam real
 * authentication will fill: today the guard answers it from a development
 * stub, and nothing above it has to change when it answers from a token.
 */
@Controller("staff")
@UseGuards(StaffGuard)
export class StaffController {
  constructor(
    private readonly staff: StaffRepository,
    private readonly service: StaffService,
  ) {}

  /** Declared before `:staffId`, which would otherwise match "me". */
  @Get("me")
  async me(@ActingStaff() acting: StaffContext) {
    const staff = await this.staff.get(acting.staffId);

    if (!staff) {
      throw new NotFoundException({
        code: "not_found",
        message: "The signed-in account no longer exists.",
      });
    }

    return staff;
  }

  @Get()
  async list(@ActingStaff() staff: StaffContext) {
    requirePermission(staff, "manageUsers");

    return this.staff.list();
  }

  /**
   * Every division in the catalogue, for the division access switches on a
   * staff member's panel. Its own route under manageUsers, because whoever
   * sets access may not hold manageProducts, and must see every division
   * whatever their own access is: you cannot grant what you cannot name.
   * Before `:staffId`, which would otherwise swallow it.
   */
  @Get("divisions")
  async divisions(@ActingStaff() staff: StaffContext) {
    requirePermission(staff, "manageUsers");

    return this.staff.divisions();
  }

  @Get(":staffId")
  async get(
    @ActingStaff() staff: StaffContext,
    @Param("staffId") staffId: string,
  ) {
    requirePermission(staff, "manageUsers");

    const member = await this.staff.get(staffId);

    if (!member) {
      throw new NotFoundException({
        code: "not_found",
        message: "No such staff member.",
      });
    }

    return member;
  }

  @Post()
  async create(
    @ActingStaff() staff: StaffContext,
    @Body(zodPipe(newStaffSchema)) body: NewStaffInput,
  ) {
    requirePermission(staff, "manageUsers");

    return this.service.create(body);
  }

  @Patch(":staffId")
  async update(
    @ActingStaff() staff: StaffContext,
    @Param("staffId") staffId: string,
    @Body(zodPipe(staffInputSchema)) body: StaffInput,
  ) {
    requirePermission(staff, "manageUsers");

    return this.service.update(staffId, body);
  }

  @Patch(":staffId/status")
  async setStatus(
    @ActingStaff() staff: StaffContext,
    @Param("staffId") staffId: string,
    @Body(zodPipe(staffStatusInputSchema)) body: StaffStatusInput,
  ) {
    requirePermission(staff, "manageUsers");

    return this.service.setStatus(staffId, body.status, staff);
  }

  /** "Resend invitation", from the Users panel. */
  @Post(":staffId/invitation")
  @HttpCode(HttpStatus.OK)
  async invite(
    @ActingStaff() staff: StaffContext,
    @Param("staffId") staffId: string,
  ) {
    requirePermission(staff, "manageUsers");

    return this.service.invite(staffId);
  }

  /**
   * Remove somebody's password, leaving the code as their way in.
   *
   * Administrator only, and that is a role rather than a switch: the spec
   * names the role, and taking away a credential is not the same authority
   * as editing an account.
   */
  @Delete(":staffId/password")
  async removePassword(
    @ActingStaff() staff: StaffContext,
    @Param("staffId") staffId: string,
  ) {
    // Both, like every other route here needs the switch: the Users screen
    // is gated on it, so an Administrator without it could hold this
    // authority with no screen that exposes it.
    requirePermission(staff, "manageUsers");
    requireRoleIn(staff, MAY_MANAGE_PASSWORDS, "remove a password");

    return this.service.removePassword(staffId, staff);
  }

  /**
   * Reset somebody's password to one the Administrator typed twice.
   *
   * The same two checks as removal, and for the same reasons: it is the
   * Administrator role, and the Users screen it lives on needs the switch.
   */
  @Put(":staffId/password")
  async resetPassword(
    @ActingStaff() staff: StaffContext,
    @Param("staffId") staffId: string,
    @Body(zodPipe(resetPasswordSchema)) body: ResetPasswordInput,
  ) {
    requirePermission(staff, "manageUsers");
    requireRoleIn(staff, MAY_MANAGE_PASSWORDS, "reset a password");

    return this.service.resetPassword(staffId, body.password, staff);
  }

  /**
   * One person's sign-in history: "date and time · method · device /
   * browser · approximate location · IP".
   *
   * Behind Manage Users rather than open to anyone: it says where a
   * colleague was and on what, which is not everybody's business.
   */
  @Get(":staffId/sign-ins")
  async signIns(
    @ActingStaff() staff: StaffContext,
    @Param("staffId") staffId: string,
  ) {
    requirePermission(staff, "manageUsers");

    return this.service.signInHistory(staffId, HISTORY_LIMIT);
  }
}

/** How much of a colleague's history the panel shows. */
const HISTORY_LIMIT = 50;

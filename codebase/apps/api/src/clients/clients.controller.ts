import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  approvedQuerySchema,
  clientQuerySchema,
  type ApprovedQuery,
  type ClientQuery,
} from "@app/contracts";
import { ActingStaff, requirePermission } from "../common/staff/staff-context.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { StaffGuard } from "../common/staff/staff.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { ClientsRepository } from "./clients.repository.js";

/**
 * Client accounts, for Acme staff.
 *
 * This is the staff view and it crosses every client on purpose. The
 * customer-facing equivalent must go through CLIENT_PRISMA, which has no
 * routes yet because nothing can prove which client a request is.
 */
@Controller("clients")
@UseGuards(StaffGuard)
export class ClientsController {
  constructor(private readonly clients: ClientsRepository) {}

  @Get()
  async list(
    @ActingStaff() staff: StaffContext,
    @Query(zodPipe(clientQuerySchema)) query: ClientQuery,
  ) {
    requirePermission(staff, "manageClients");

    return this.clients.list(query);
  }

  @Get(":clientId")
  async get(
    @ActingStaff() staff: StaffContext,
    @Param("clientId") clientId: string,
  ) {
    requirePermission(staff, "manageClients");

    const client = await this.clients.get(clientId);

    if (!client) {
      throw new NotFoundException({
        code: "not_found",
        message: "No such client.",
      });
    }

    return client;
  }

  /**
   * A client's approved range — the prices they actually pay.
   *
   * Gated on `managePricing` rather than `manageClients`: the rest of a client
   * record is contact detail, this is money.
   */
  @Get(":clientId/products")
  async approved(
    @ActingStaff() staff: StaffContext,
    @Param("clientId") clientId: string,
    @Query(zodPipe(approvedQuerySchema)) query: ApprovedQuery,
  ) {
    requirePermission(staff, "managePricing");

    return this.clients.listApproved(clientId, query);
  }
}

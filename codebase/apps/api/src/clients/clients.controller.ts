import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  addApprovedSchema,
  addressInputSchema,
  approvedPriceSchema,
  approvedQuerySchema,
  clientDetailsSchema,
  clientQuerySchema,
  clientStatusInputSchema,
  creditLimitInputSchema,
  MAY_SET_CREDIT_LIMITS,
  newClientSchema,
  type AddApprovedInput,
  type AddressInput,
  type ApprovedPriceInput,
  type ApprovedQuery,
  type ClientDetailsInput,
  type ClientQuery,
  type ClientStatusInput,
  type CreditLimitInput,
  type NewClientInput,
} from "@app/contracts";
import {
  ActingStaff,
  requireAddressAdministrator,
  requirePermission,
  requireRoleIn,
} from "../common/staff/staff-context.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { requireDivisions } from "../common/staff/division-access.js";
import { StaffGuard } from "../auth/session.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { ClientsRepository } from "./clients.repository.js";
import { ClientsService } from "./clients.service.js";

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
  constructor(
    private readonly clients: ClientsRepository,
    private readonly service: ClientsService,
  ) {}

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

  @Post()
  async create(
    @ActingStaff() staff: StaffContext,
    @Body(zodPipe(newClientSchema)) body: NewClientInput,
  ) {
    requirePermission(staff, "manageClients");

    return this.service.create(body, staff);
  }

  @Patch(":clientId")
  async update(
    @ActingStaff() staff: StaffContext,
    @Param("clientId") clientId: string,
    @Body(zodPipe(clientDetailsSchema)) body: ClientDetailsInput,
  ) {
    requirePermission(staff, "manageClients");

    return this.service.update(clientId, body);
  }

  @Patch(":clientId/status")
  async setStatus(
    @ActingStaff() staff: StaffContext,
    @Param("clientId") clientId: string,
    @Body(zodPipe(clientStatusInputSchema)) body: ClientStatusInput,
  ) {
    requirePermission(staff, "manageClients");

    return this.service.setStatus(clientId, body.status);
  }

  /**
   * The credit limit (decision log, 27 Nov 2026 D7). Administrator only, as
   * a role rather than a switch, because that is what Acme said. It is shown
   * to the client and never enforced here.
   */
  @Patch(":clientId/credit-limit")
  async setCreditLimit(
    @ActingStaff() staff: StaffContext,
    @Param("clientId") clientId: string,
    @Body(zodPipe(creditLimitInputSchema)) body: CreditLimitInput,
  ) {
    requireRoleIn(staff, MAY_SET_CREDIT_LIMITS, "set a credit limit");

    return this.service.setCreditLimit(clientId, body.creditLimitFils);
  }

  // --- branches ----------------------------------------------------------
  // Decision D3: an Administrator and nobody else, not even someone who can
  // otherwise manage clients. A role check rather than a permission switch,
  // because that is what the decision says.

  @Post(":clientId/addresses")
  async addAddress(
    @ActingStaff() staff: StaffContext,
    @Param("clientId") clientId: string,
    @Body(zodPipe(addressInputSchema)) body: AddressInput,
  ) {
    requireAddressAdministrator(staff);

    return this.service.addAddress(clientId, body, staff);
  }

  @Patch(":clientId/addresses/:addressId")
  async updateAddress(
    @ActingStaff() staff: StaffContext,
    @Param("clientId") clientId: string,
    @Param("addressId") addressId: string,
    @Body(zodPipe(addressInputSchema)) body: AddressInput,
  ) {
    requireAddressAdministrator(staff);

    return this.service.updateAddress(clientId, addressId, body, staff);
  }

  /** Every version of one address: what changed, who changed it and when. */
  @Get(":clientId/addresses/:addressId/history")
  async addressHistory(
    @ActingStaff() staff: StaffContext,
    @Param("clientId") clientId: string,
    @Param("addressId") addressId: string,
  ) {
    // Reading history is not the Administrator-only act that changing an
    // address is. Anyone who may open the client may see what happened to it.
    requirePermission(staff, "manageClients");

    return this.clients.addressHistory(clientId, addressId);
  }

  /** A soft delete: the branch and all its versions stay. */
  @Delete(":clientId/addresses/:addressId")
  async removeAddress(
    @ActingStaff() staff: StaffContext,
    @Param("clientId") clientId: string,
    @Param("addressId") addressId: string,
  ) {
    requireAddressAdministrator(staff);

    return this.service.removeAddress(clientId, addressId, staff);
  }

  // --- approved range ----------------------------------------------------

  @Post(":clientId/products")
  async addApproved(
    @ActingStaff() staff: StaffContext,
    @Param("clientId") clientId: string,
    @Body(zodPipe(addApprovedSchema)) body: AddApprovedInput,
  ) {
    requirePermission(staff, "managePricing");
    // Division access covers the catalogue, and a client's range is chosen
    // from it: a product in a closed division cannot be added here either.
    requireDivisions(
      staff,
      await this.clients.divisionsOf(body.items.map((item) => item.productId)),
    );

    return this.service.addApproved(clientId, body, staff);
  }

  /**
   * Every change to this client's range: who, what it was, what it became,
   * and when. Readable by anyone who may open the client, like an address's
   * history: changing a price needs managePricing, seeing who did does not.
   */
  @Get(":clientId/products/history")
  async rangeHistory(
    @ActingStaff() staff: StaffContext,
    @Param("clientId") clientId: string,
    @Query("productId") productId?: string,
    @Query("page") page?: string,
  ) {
    requirePermission(staff, "manageClients");

    return this.clients.rangeHistory(clientId, {
      productId: productId?.trim() || undefined,
      page: Number(page) || 1,
    });
  }

  @Patch(":clientId/products/:productId")
  async setApprovedPrice(
    @ActingStaff() staff: StaffContext,
    @Param("clientId") clientId: string,
    @Param("productId") productId: string,
    @Body(zodPipe(approvedPriceSchema)) body: ApprovedPriceInput,
  ) {
    requirePermission(staff, "managePricing");
    requireDivisions(staff, await this.clients.divisionsOf([productId]));

    return this.service.setApprovedPrice(clientId, productId, body, staff);
  }

  @Delete(":clientId/products/:productId")
  async removeApproved(
    @ActingStaff() staff: StaffContext,
    @Param("clientId") clientId: string,
    @Param("productId") productId: string,
  ) {
    requirePermission(staff, "managePricing");
    requireDivisions(staff, await this.clients.divisionsOf([productId]));

    return this.service.removeApproved(clientId, productId, staff);
  }
}

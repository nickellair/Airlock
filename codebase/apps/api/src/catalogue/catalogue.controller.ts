import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  productInputSchema,
  productQuerySchema,
  productStatusInputSchema,
  type ProductInput,
  type ProductQuery,
  type ProductStatusInput,
  CATALOGUE_READERS,
} from "@app/contracts";
import { ClientsRepository } from "../clients/clients.repository.js";
import {
  ActingStaff,
  requireAnyPermission,
  requirePermission,
} from "../common/staff/staff-context.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { divisionWhere, requireDivision } from "../common/staff/division-access.js";
import { StaffGuard } from "../auth/session.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { ProductsRepository } from "./products.repository.js";
import { ProductsService } from "./products.service.js";

/**
 * The catalogue, for Acme staff.
 *
 * Reads are gated on `manageProducts` rather than left open: the catalogue
 * carries base prices, and who may see a price is a question the permission
 * switches already answer.
 */
@Controller("products")
@UseGuards(StaffGuard)
export class CatalogueController {
  constructor(
    private readonly products: ProductsRepository,
    private readonly service: ProductsService,
    private readonly clients: ClientsRepository,
  ) {}

  /** Both of these precede `:productId`, which would otherwise swallow them. */
  @Get("divisions")
  async divisions(@ActingStaff() staff: StaffContext) {
    // The same readers as the list below, because the Products screen shows
    // both together: one refusing while the other answers took the whole
    // screen down for Sales on its default switches.
    requireAnyPermission(staff, CATALOGUE_READERS);

    return this.products.countByDivision(divisionWhere(staff));
  }

  @Get("categories")
  async categories(
    @ActingStaff() staff: StaffContext,
    @Query("division") division?: string,
  ) {
    requireAnyPermission(staff, CATALOGUE_READERS);

    const named = division?.trim() || undefined;
    if (named) requireDivision(staff, named);

    return this.products.listCategories(named, divisionWhere(staff));
  }

  @Get()
  async list(
    @ActingStaff() staff: StaffContext,
    @Query(zodPipe(productQuerySchema)) query: ProductQuery,
  ) {
    requireAnyPermission(staff, CATALOGUE_READERS);

    // Also the picker that adds products to a client's range, so a closed
    // division's products cannot be chosen there either.
    return this.products.list({ ...query, within: divisionWhere(staff) });
  }

  @Get(":productId")
  async get(
    @ActingStaff() staff: StaffContext,
    @Param("productId") productId: string,
  ) {
    requirePermission(staff, "manageProducts");

    return this.productInReach(staff, productId);
  }

  /**
   * The product, once it is known to exist and to be in a division this
   * person works with. A 403 that names the division rather than a 404: the
   * product is real, and "not found" would send someone looking for a typo.
   */
  private async productInReach(staff: StaffContext, productId: string) {
    const product = await this.products.get(productId);

    if (!product) {
      throw new NotFoundException({
        code: "not_found",
        message: "No such product.",
      });
    }

    requireDivision(staff, product.division);
    return product;
  }

  /**
   * Which clients may order this product, and what each pays.
   *
   * It reads across into the clients repository because the answer is about
   * the approved range, which belongs to clients. Seeing another client's
   * price needs `managePricing`, not just catalogue access.
   */
  @Get(":productId/clients")
  async clientAccess(
    @ActingStaff() staff: StaffContext,
    @Param("productId") productId: string,
  ) {
    requirePermission(staff, "managePricing");
    await this.productInReach(staff, productId);

    return this.clients.listClientAccess(productId);
  }

  @Post()
  async create(
    @ActingStaff() staff: StaffContext,
    @Body(zodPipe(productInputSchema)) body: ProductInput,
  ) {
    requirePermission(staff, "manageProducts");
    // Which also stops a restricted account founding a new division: a name
    // they were not given is a division they do not have.
    requireDivision(staff, body.division);

    return this.service.create(body);
  }

  @Patch(":productId")
  async update(
    @ActingStaff() staff: StaffContext,
    @Param("productId") productId: string,
    @Body(zodPipe(productInputSchema)) body: ProductInput,
  ) {
    requirePermission(staff, "manageProducts");
    // Both ends: the division it is in now, and the one it is being moved to.
    await this.productInReach(staff, productId);
    requireDivision(staff, body.division);

    return this.service.update(productId, body);
  }

  /** Hiding a product from clients, which is never a delete. */
  @Patch(":productId/status")
  async setStatus(
    @ActingStaff() staff: StaffContext,
    @Param("productId") productId: string,
    @Body(zodPipe(productStatusInputSchema)) body: ProductStatusInput,
  ) {
    requirePermission(staff, "manageProducts");
    await this.productInReach(staff, productId);

    return this.service.setStatus(productId, body.status);
  }

  /**
   * Archive: out of the catalogue and out of every client's range.
   *
   * A POST rather than a DELETE, because nothing is deleted and the response
   * says how many approved rows went with it.
   */
  @Post(":productId/archive")
  @HttpCode(HttpStatus.OK)
  async archive(
    @ActingStaff() staff: StaffContext,
    @Param("productId") productId: string,
  ) {
    requirePermission(staff, "manageProducts");
    await this.productInReach(staff, productId);

    return this.service.archive(productId, staff);
  }
}

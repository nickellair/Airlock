import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  UseGuards,
} from "@nestjs/common";
import { productQuerySchema, type ProductQuery } from "@app/contracts";
import { ClientsRepository } from "../clients/clients.repository.js";
import { ActingStaff, requirePermission } from "../common/staff/staff-context.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { StaffGuard } from "../common/staff/staff.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { ProductsRepository } from "./products.repository.js";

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
    private readonly clients: ClientsRepository,
  ) {}

  /** Both of these precede `:productId`, which would otherwise swallow them. */
  @Get("divisions")
  async divisions(@ActingStaff() staff: StaffContext) {
    requirePermission(staff, "manageProducts");

    return this.products.countByDivision();
  }

  @Get("categories")
  async categories(
    @ActingStaff() staff: StaffContext,
    @Query("division") division?: string,
  ) {
    requirePermission(staff, "manageProducts");

    return this.products.listCategories(division?.trim() || undefined);
  }

  @Get()
  async list(
    @ActingStaff() staff: StaffContext,
    @Query(zodPipe(productQuerySchema)) query: ProductQuery,
  ) {
    requirePermission(staff, "manageProducts");

    return this.products.list(query);
  }

  @Get(":productId")
  async get(
    @ActingStaff() staff: StaffContext,
    @Param("productId") productId: string,
  ) {
    requirePermission(staff, "manageProducts");

    const product = await this.products.get(productId);

    if (!product) {
      throw new NotFoundException({
        code: "not_found",
        message: "No such product.",
      });
    }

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

    return this.clients.listClientAccess(productId);
  }
}

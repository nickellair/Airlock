import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  UseGuards,
} from "@nestjs/common";
import { orderQuerySchema, type OrderQuery } from "@app/contracts";
import { ActingStaff, requirePermission } from "../common/staff/staff-context.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { StaffGuard } from "../common/staff/staff.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { OrdersRepository } from "./orders.repository.js";

/**
 * The order book, for Acme staff.
 *
 * Every handler checks `viewOrders` even though the stub staff member always
 * holds it: the check is the thing that starts working the day the guard reads
 * a real token, and adding it afterwards means auditing every route again.
 *
 * There is no POST here. Placing an order is a client action, so it belongs to
 * the customer-facing API and cannot be exposed until a request can prove
 * which client it is. See OrdersService.place().
 */
@Controller("orders")
@UseGuards(StaffGuard)
export class OrdersController {
  constructor(private readonly orders: OrdersRepository) {}

  /**
   * Declared before `:reference` because Nest matches routes in order and
   * "counts" would otherwise be read as an order reference.
   */
  @Get("counts")
  async counts(@ActingStaff() staff: StaffContext) {
    requirePermission(staff, "viewOrders");

    const [byStatus, awaitingAcknowledgement] = await Promise.all([
      this.orders.countByStatus(),
      this.orders.countAwaitingAcknowledgement(),
    ]);

    return { ...byStatus, awaitingAcknowledgement };
  }

  @Get()
  async list(
    @ActingStaff() staff: StaffContext,
    @Query(zodPipe(orderQuerySchema)) query: OrderQuery,
  ) {
    requirePermission(staff, "viewOrders");

    return this.orders.list({
      q: query.q,
      page: query.page,
      status: query.status,
      clientId: query.client,
    });
  }

  @Get(":reference")
  async get(
    @ActingStaff() staff: StaffContext,
    @Param("reference") reference: string,
  ) {
    requirePermission(staff, "viewOrders");

    const order = await this.orders.get(reference);

    if (!order) {
      throw new NotFoundException({
        code: "not_found",
        message: `No order with reference ${reference}.`,
      });
    }

    return order;
  }
}

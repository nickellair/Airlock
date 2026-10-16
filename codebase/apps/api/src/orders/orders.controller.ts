import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  advanceOrderSchema,
  orderQuerySchema,
  setSoNumberSchema,
  type AdvanceOrderInput,
  type OrderQuery,
  type SetSoNumberInput,
} from "@app/contracts";
import { ActingStaff, requirePermission } from "../common/staff/staff-context.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { StaffGuard } from "../common/staff/staff.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { OrdersRepository } from "./orders.repository.js";
import { OrdersService } from "./orders.service.js";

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
  constructor(
    private readonly orders: OrdersRepository,
    private readonly service: OrdersService,
  ) {}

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

  /**
   * Move an order one step along the flow.
   *
   * There is no "set status to X" route and there will not be one. The body
   * carries no target, so the server alone decides where an order can go next
   * — which is what makes skipping a step impossible rather than merely
   * discouraged.
   */
  @Post(":reference/advance")
  @HttpCode(HttpStatus.OK)
  async advance(
    @ActingStaff() staff: StaffContext,
    @Param("reference") reference: string,
    @Body(zodPipe(advanceOrderSchema)) body: AdvanceOrderInput,
  ) {
    requirePermission(staff, "updateOrderStatus");

    return this.service.advance(reference, staff, body);
  }

  /** Correcting an SO number, which the spec allows at any time. */
  @Post(":reference/so-number")
  @HttpCode(HttpStatus.OK)
  async setSoNumber(
    @ActingStaff() staff: StaffContext,
    @Param("reference") reference: string,
    @Body(zodPipe(setSoNumberSchema)) body: SetSoNumberInput,
  ) {
    requirePermission(staff, "updateOrderStatus");

    return this.service.setSoNumber(reference, staff, body.soNumber);
  }
}

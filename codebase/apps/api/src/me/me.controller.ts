import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { placeOrderSchema, type PlaceOrderInput } from "@app/contracts";
import { ClientGuard, CurrentClient } from "../auth/session.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { OrdersService } from "../orders/orders.service.js";
import { MeRepository } from "./me.repository.js";

/**
 * The customer-facing API: everything the mobile app reads and writes.
 *
 * Mounted at /me rather than /clients/:id/... deliberately. There is no
 * client id anywhere in these paths, because a path parameter is something a
 * caller chooses and the whole guarantee here is that a client can only ever
 * reach their own rows. The id comes from the session, through the scope, and
 * from nowhere else.
 *
 * ClientGuard on the controller, not per route: a customer endpoint that
 * forgot it would run without a scope, and CLIENT_PRISMA would throw rather
 * than serve unscoped rows, but a guard that cannot be forgotten is better
 * than an error that is merely loud.
 */
@Controller("me")
@UseGuards(ClientGuard)
export class MeController {
  constructor(
    private readonly repository: MeRepository,
    private readonly orders: OrdersService,
  ) {}

  /** The client's approved range, priced for them. */
  @Get("products")
  async products() {
    return this.repository.products();
  }

  /** Delivery addresses, for the picker on the cart. */
  @Get("addresses")
  async addresses() {
    return this.repository.addresses();
  }

  @Get("orders")
  async orders_() {
    return this.repository.orders();
  }

  /**
   * One order.
   *
   * A reference belonging to another client is simply not found. The scoped
   * client has already filtered it away, so this cannot distinguish "does not
   * exist" from "is not yours", which is the answer we want either way.
   */
  @Get("orders/:reference")
  async order(@Param("reference") reference: string) {
    const order = await this.repository.order(reference);

    if (!order) {
      throw new NotFoundException({
        code: "not_found",
        message: "No such order.",
      });
    }

    return order;
  }

  /**
   * Place the cart as an order.
   *
   * The client id is an argument from the scope, never from the body: see
   * placeOrderSchema, which has no clientId field at all. OrdersService.place
   * prices every line from the approved range and ignores anything the device
   * might have said about money.
   *
   * This runs on the unscoped client inside the service, which is a
   * sanctioned exception to the customer-side rule, because client scope is
   * read-only by design. There are two such writes: placing an order here,
   * and the record the assistant keeps of each turn.
   */
  @Post("orders")
  @HttpCode(HttpStatus.CREATED)
  async place(
    @CurrentClient() clientId: string,
    @Body(zodPipe(placeOrderSchema)) body: PlaceOrderInput,
  ) {
    return this.orders.place(clientId, body);
  }
}

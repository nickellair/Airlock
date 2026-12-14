import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Put,
  UseGuards,
} from "@nestjs/common";
import {
  placeOrderSchema,
  registerDeviceSchema,
  type PlaceOrderInput,
  type RegisterDeviceInput,
} from "@app/contracts";
import {
  ClientGuard,
  CurrentClient,
  CurrentSession,
} from "../auth/session.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { DevicesService } from "../notifications/devices.service.js";
import { FavouritesService } from "../favourites/favourites.service.js";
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
    private readonly devices: DevicesService,
    private readonly favouritesService: FavouritesService,
  ) {}

  /** The client's approved range, priced for them. */
  @Get("products")
  async products() {
    return this.repository.products();
  }

  /**
   * The client's own terms, for the Account tab: payment terms, account
   * manager and credit limit. Repeatable, unlike the sign-in response, so a
   * limit Acme changes today is on the phone today.
   */
  @Get("profile")
  async profile() {
    return this.repository.profile();
  }

  /**
   * Acme's contact details for the Contact Acme screen, as an Administrator set
   * them in the admin panel (decision log, 11 Dec 2026).
   */
  @Get("contact")
  async contact() {
    return this.repository.contact();
  }

  /** The ids of the products the client has marked as favourites. */
  @Get("favourites")
  async favourites() {
    return this.repository.favourites();
  }

  /**
   * Mark a product as a favourite. The product id is the only thing taken
   * from the path; whose favourite it is comes from the scope.
   */
  @Put("favourites/:productId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async markFavourite(
    @CurrentClient() clientId: string,
    @Param("productId") productId: string,
  ): Promise<void> {
    await this.favouritesService.mark(clientId, productId);
  }

  @Delete("favourites/:productId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async unmarkFavourite(
    @CurrentClient() clientId: string,
    @Param("productId") productId: string,
  ): Promise<void> {
    await this.favouritesService.unmark(clientId, productId);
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
   * read-only by design. There are four such writes: placing an order
   * here, marking a favourite above, registering a phone for notifications
   * below, and the record the assistant keeps of each turn.
   */
  @Post("orders")
  @HttpCode(HttpStatus.CREATED)
  async place(
    @CurrentClient() clientId: string,
    @Body(zodPipe(placeOrderSchema)) body: PlaceOrderInput,
  ) {
    return this.orders.place(clientId, body);
  }

  /**
   * This phone, for order notifications.
   *
   * Tied to the session the request came under, so signing out of this phone
   * is what stops it receiving them. Sent after sign-in and again whenever
   * the token changes; sending the same token twice changes nothing.
   */
  @Put("devices")
  @HttpCode(HttpStatus.NO_CONTENT)
  async registerDevice(
    @CurrentClient() clientId: string,
    @CurrentSession() sessionId: string,
    @Body(zodPipe(registerDeviceSchema)) body: RegisterDeviceInput,
  ): Promise<void> {
    await this.devices.register(clientId, sessionId, body);
  }

  /** This phone, no longer. For when the client turns notifications off. */
  @Delete("devices")
  @HttpCode(HttpStatus.NO_CONTENT)
  async unregisterDevice(@CurrentSession() sessionId: string): Promise<void> {
    await this.devices.unregister(sessionId);
  }
}

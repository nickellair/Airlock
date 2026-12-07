import { Module } from "@nestjs/common";
import { ScopeModule } from "../common/scope/scope.module.js";
import { FavouritesModule } from "../favourites/favourites.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";
import { OrdersModule } from "../orders/orders.module.js";
import { MeController } from "./me.controller.js";
import { MeRepository } from "./me.repository.js";

/**
 * The customer-facing module.
 *
 * ScopeModule is what makes this safe: it provides CLIENT_PRISMA, and
 * MeRepository can inject nothing else to reach the database. OrdersModule is
 * imported only for OrdersService.place, NotificationsModule only for
 * DevicesService, and FavouritesModule only for FavouritesService: the three
 * writes a client's request may make here.
 *
 * Note what is absent. PrismaService is not provided here, so a customer
 * handler cannot reach the unscoped client by accident; doing so would mean
 * adding an import to this file, which is a visible diff in review.
 */
@Module({
  imports: [ScopeModule, OrdersModule, NotificationsModule, FavouritesModule],
  controllers: [MeController],
  providers: [MeRepository],
})
export class MeModule {}

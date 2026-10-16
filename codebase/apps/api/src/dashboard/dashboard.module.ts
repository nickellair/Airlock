import { Module } from "@nestjs/common";
import { CatalogueModule } from "../catalogue/catalogue.module.js";
import { ClientsModule } from "../clients/clients.module.js";
import { StaffModule } from "../common/staff/staff.module.js";
import { OrdersModule } from "../orders/orders.module.js";
import { DashboardController } from "./dashboard.controller.js";
import { DashboardService } from "./dashboard.service.js";

/**
 * The dashboard composes the three read repositories rather than querying for
 * itself, so its numbers are the same ones the list screens show.
 */
@Module({
  imports: [StaffModule, OrdersModule, ClientsModule, CatalogueModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}

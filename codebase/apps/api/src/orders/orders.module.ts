import { Module } from "@nestjs/common";
import { StaffModule } from "../common/staff/staff.module.js";
import { OrdersController } from "./orders.controller.js";
import { OrdersRepository } from "./orders.repository.js";

@Module({
  imports: [StaffModule],
  controllers: [OrdersController],
  providers: [OrdersRepository],
  exports: [OrdersRepository],
})
export class OrdersModule {}

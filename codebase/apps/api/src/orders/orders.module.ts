import { Module } from "@nestjs/common";
import { OrdersRepository } from "./orders.repository.js";

@Module({
  providers: [OrdersRepository],
  exports: [OrdersRepository],
})
export class OrdersModule {}

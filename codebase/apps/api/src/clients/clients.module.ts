import { Module } from "@nestjs/common";
import { StaffModule } from "../common/staff/staff.module.js";
import { ClientsController } from "./clients.controller.js";
import { ClientsRepository } from "./clients.repository.js";

@Module({
  imports: [StaffModule],
  controllers: [ClientsController],
  providers: [ClientsRepository],
  exports: [ClientsRepository],
})
export class ClientsModule {}

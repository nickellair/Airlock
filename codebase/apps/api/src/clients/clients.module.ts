import { Module } from "@nestjs/common";
import { StaffModule } from "../common/staff/staff.module.js";
import { ClientsController } from "./clients.controller.js";
import { ClientsRepository } from "./clients.repository.js";
import { ClientsService } from "./clients.service.js";

@Module({
  imports: [StaffModule],
  controllers: [ClientsController],
  providers: [ClientsRepository, ClientsService],
  exports: [ClientsRepository],
})
export class ClientsModule {}

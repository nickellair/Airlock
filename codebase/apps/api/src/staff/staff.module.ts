import { Module } from "@nestjs/common";
import { StaffModule as StaffContextModule } from "../common/staff/staff.module.js";
import { StaffController } from "./staff.controller.js";
import { StaffRepository } from "./staff.repository.js";
import { StaffService } from "./staff.service.js";

@Module({
  imports: [StaffContextModule],
  controllers: [StaffController],
  providers: [StaffRepository, StaffService],
  exports: [StaffRepository],
})
export class StaffAccountsModule {}

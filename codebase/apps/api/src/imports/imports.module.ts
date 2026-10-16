import { Module } from "@nestjs/common";
import { StaffModule } from "../common/staff/staff.module.js";
import { ImportsController } from "./imports.controller.js";
import { ImportsService } from "./imports.service.js";

@Module({
  imports: [StaffModule],
  controllers: [ImportsController],
  providers: [ImportsService],
})
export class ImportsModule {}

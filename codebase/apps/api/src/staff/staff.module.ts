import { Module } from "@nestjs/common";
import { StaffController } from "./staff.controller.js";
import { StaffRepository } from "./staff.repository.js";
import { StaffService } from "./staff.service.js";

/**
 * Acme's own staff accounts: the Users screen.
 *
 * The guard it sits behind comes from the global AuthModule, so there is
 * nothing to import for it. The alias this file used to carry — StaffModule
 * as StaffContextModule, to tell it apart from this one — went with the
 * development stand-in it existed to provide.
 */
@Module({
  controllers: [StaffController],
  providers: [StaffRepository, StaffService],
  exports: [StaffRepository],
})
export class StaffAccountsModule {}

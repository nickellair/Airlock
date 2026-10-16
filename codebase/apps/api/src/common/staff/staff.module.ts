import { Module } from "@nestjs/common";
import { StaffGuard } from "./staff.guard.js";

/**
 * Imported by every staff-facing feature module, which then applies the guard
 * with `@UseGuards(StaffGuard)` on the controller.
 *
 * It is not applied globally: the health endpoints are reachable without a
 * staff member, and making each staff controller name the guard keeps "this is
 * behind authentication" visible in the file you are reading.
 */
@Module({
  providers: [StaffGuard],
  exports: [StaffGuard],
})
export class StaffModule {}

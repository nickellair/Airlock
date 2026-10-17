import { Global, Module } from "@nestjs/common";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { SessionGuard, StaffGuard } from "./session.guard.js";

/**
 * Global because every other module's controllers use StaffGuard.
 *
 * A guard is instantiated by the module that declares the controller using
 * it, so without this each of the nine would have to import AuthModule — and
 * forgetting one is a runtime failure on a route rather than a compile error.
 */
@Global()
@Module({
  controllers: [AuthController],
  providers: [AuthService, StaffGuard, SessionGuard],
  exports: [AuthService, StaffGuard, SessionGuard],
})
export class AuthModule {}

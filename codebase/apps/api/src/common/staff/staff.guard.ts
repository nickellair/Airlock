import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Permission, Role } from "@app/contracts";
import { PrismaService } from "../../prisma/prisma.service.js";
import type { Env } from "../../config/env.js";
import type { StaffContext, StaffRequest } from "./staff-context.js";

/**
 * THERE IS NO AUTHENTICATION YET. This guard stands in for it.
 *
 * It attaches a fixed, seeded Administrator to every staff request so the
 * admin-facing API can be built and tested before the auth phase. That is safe
 * only because staff legitimately cross every client, so there is no data
 * boundary being faked here — only identity.
 *
 * The customer-facing half is a different matter and is NOT stubbed: see
 * ScopeModule, which still throws when a request has no scope. A client's
 * `clientId` is a privacy boundary, and a stub there would be a leak.
 *
 * Two consequences while this is in place:
 *
 *   - Every OrderEvent written is stamped with the stub's id and name.
 *     Development data only, and `pnpm db:reset` clears it.
 *   - Permission checks always pass, because the stub is an Administrator.
 *     Code them anyway — they are what the guard will start enforcing.
 *
 * When auth lands, this file is where the token is verified, and the rest of
 * the API does not change.
 */
const DEVELOPMENT_STAFF_EMAIL = "sam@acmefoods.example";

@Injectable()
export class StaffGuard implements CanActivate {
  /** Resolved once: the stub is the same account on every request. */
  private cached: StaffContext | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<StaffRequest>();

    request.staff = await this.actingStaff();

    return true;
  }

  private async actingStaff(): Promise<StaffContext> {
    if (this.cached) return this.cached;

    // A guard that trusts no credentials must never run in production. This
    // throws on the first request rather than at boot so that `pnpm build`
    // and image builds stay unaffected.
    if (this.config.get("NODE_ENV", { infer: true }) === "production") {
      throw new Error(
        "StaffGuard is a development stand-in for authentication and refuses " +
          "to run in production. Replace it before deploying.",
      );
    }

    const staff = await this.prisma.staff.findUnique({
      where: { email: DEVELOPMENT_STAFF_EMAIL },
      select: { id: true, name: true, role: true, permissions: true },
    });

    if (!staff) {
      throw new UnauthorizedException({
        code: "unauthenticated",
        message:
          `No staff account for ${DEVELOPMENT_STAFF_EMAIL}. ` +
          "Run `pnpm db:seed` to create the development accounts.",
      });
    }

    this.cached = {
      staffId: staff.id,
      name: staff.name,
      role: staff.role as Role,
      permissions: staff.permissions as Permission[],
    };

    return this.cached;
  }
}

import { Controller, Get } from "@nestjs/common";
import { HealthCheck, HealthCheckService } from "@nestjs/terminus";
import { PrismaService } from "../prisma/prisma.service.js";

@Controller()
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly prisma: PrismaService,
  ) {}

  /** Liveness: is the process up? Checks nothing external on purpose. */
  @Get("healthz")
  @HealthCheck()
  liveness() {
    return this.health.check([]);
  }

  /** Readiness: can we serve traffic? A dead database means not ready. */
  @Get("readyz")
  @HealthCheck()
  readiness() {
    return this.health.check([
      async () => {
        try {
          await this.prisma.$queryRaw`SELECT 1`;
          return { database: { status: "up" } };
        } catch (error) {
          return {
            database: {
              status: "down",
              message: error instanceof Error ? error.message : "unknown",
            },
          };
        }
      },
    ]);
  }
}

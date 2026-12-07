import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { CATALOGUE_READERS } from "@app/contracts";
import { ActingStaff, requireAnyPermission, requirePermission } from "../common/staff/staff-context.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { StaffGuard } from "../auth/session.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { DashboardService } from "./dashboard.service.js";
import { divisionWhere } from "../common/staff/division-access.js";

const recentQuerySchema = z.object({
  limit: z.coerce.number().int().positive().max(50).default(5).catch(5),
});

/**
 * Three routes rather than one, because the dashboard renders them in three
 * separate Suspense boundaries and each should be able to stream as soon as it
 * is ready instead of waiting on the slowest.
 */
@Controller("dashboard")
@UseGuards(StaffGuard)
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get("summary")
  async summary(@ActingStaff() staff: StaffContext) {
    requirePermission(staff, "viewOrders");

    // Request time, deliberately: "today" is not something to cache.
    return this.dashboard.summary(new Date());
  }

  @Get("recent-orders")
  async recentOrders(
    @ActingStaff() staff: StaffContext,
    @Query(zodPipe(recentQuerySchema)) query: { limit: number },
  ) {
    requirePermission(staff, "viewOrders");

    return this.dashboard.recentOrders(query.limit);
  }

  @Get("catalogue")
  async catalogue(@ActingStaff() staff: StaffContext) {
    requireAnyPermission(staff, CATALOGUE_READERS);

    return this.dashboard.catalogue(divisionWhere(staff));
  }
}

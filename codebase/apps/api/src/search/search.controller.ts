import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { searchQuerySchema, type SearchQuery } from "@app/contracts";
import { ActingStaff, requirePermission } from "../common/staff/staff-context.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { StaffGuard } from "../common/staff/staff.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { SearchService } from "./search.service.js";

@Controller("search")
@UseGuards(StaffGuard)
export class SearchController {
  constructor(private readonly search: SearchService) {}

  /**
   * One permission covers all three groups. Splitting it would mean a palette
   * that silently returns less for some staff than others, which reads as a
   * broken search rather than a withheld one.
   */
  @Get()
  async everything(
    @ActingStaff() staff: StaffContext,
    @Query(zodPipe(searchQuerySchema)) query: SearchQuery,
  ) {
    requirePermission(staff, "viewOrders");

    return this.search.everything(query.q);
  }
}

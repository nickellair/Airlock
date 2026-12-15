import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { canReadCatalogue, searchQuerySchema, type SearchQuery } from "@app/contracts";
import { ActingStaff, requirePermission } from "../common/staff/staff-context.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { StaffGuard } from "../auth/session.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { SearchService } from "./search.service.js";
import { divisionWhere } from "../common/staff/division-access.js";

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

    // Someone not offered the catalogue gets no product hits either: each
    // one would open a product panel that refuses them. An empty list of
    // divisions matches nothing, so the same filter does it.
    const within = canReadCatalogue(staff.permissions)
      ? divisionWhere(staff)
      : { division: { in: [] } };

    // The same for clients: each hit opens a client page, which needs
    // Manage Clients.
    return this.search.everything(
      query.q,
      within,
      staff.permissions.includes("manageClients"),
    );
  }
}

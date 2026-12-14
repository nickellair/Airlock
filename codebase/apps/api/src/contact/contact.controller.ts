import { Body, Controller, Get, Put, UseGuards } from "@nestjs/common";
import { MAY_EDIT_ACME_CONTACT, acmeContactInputSchema, type AcmeContactSave } from "@app/contracts";
import { StaffGuard } from "../auth/session.guard.js";
import { ActingStaff, requireRoleIn } from "../common/staff/staff-context.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { ContactService } from "./contact.service.js";

/**
 * Acme's contact details, as the admin panel's Contact details page reads and
 * saves them. Any staff member may read them; only an Administrator may
 * change them, as a role rather than a switch (decision log, 11 Dec 2026
 * D1). Clients read the same details from GET /me/contact.
 */
@Controller("contact")
@UseGuards(StaffGuard)
export class ContactController {
  constructor(private readonly service: ContactService) {}

  @Get()
  async read() {
    return this.service.read();
  }

  @Put()
  async replace(
    @ActingStaff() staff: StaffContext,
    @Body(zodPipe(acmeContactInputSchema)) body: AcmeContactSave,
  ) {
    requireRoleIn(staff, MAY_EDIT_ACME_CONTACT, "change Acme's contact details");

    return this.service.replace(body, staff);
  }
}

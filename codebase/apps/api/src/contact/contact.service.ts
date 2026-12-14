import { Injectable } from "@nestjs/common";
import type { AcmeContact, AcmeContactSave } from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { ACME_CONTACT_ID, readAcmeContact } from "./contact-read.js";

/**
 * Acme's contact details for staff (decision log, 11 Dec 2026).
 *
 * A save replaces the whole set in one transaction: the singleton row, then
 * every contact point deleted and the new list written in its new order. The
 * list is short (twelve at most) and edited as one form, so replacing it is
 * simpler than diffing it, and it leaves `position` with no gaps.
 */
@Injectable()
export class ContactService {
  constructor(private readonly prisma: PrismaService) {}

  read(): Promise<AcmeContact> {
    return readAcmeContact(this.prisma, { forStaff: true });
  }

  /** `input` has already been parsed by acmeContactInputSchema at the edge. */
  async replace(input: AcmeContactSave, staff: StaffContext): Promise<AcmeContact> {
    const details = {
      heading: input.heading,
      subheading: input.subheading,
      hours: input.hours,
      office: input.office,
      updatedByName: staff.name,
    };

    await this.prisma.$transaction([
      this.prisma.acmeContact.upsert({
        where: { id: ACME_CONTACT_ID },
        create: { id: ACME_CONTACT_ID, ...details },
        update: details,
      }),
      this.prisma.contactPoint.deleteMany({}),
      this.prisma.contactPoint.createMany({
        data: input.points.map((point, position) => ({
          kind: point.kind,
          label: point.label,
          value: point.value,
          position,
        })),
      }),
    ]);

    return this.read();
  }
}

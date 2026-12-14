import type { AcmeContact } from "@app/contracts";

/**
 * The two reads every route needs, written once.
 *
 * Takes the narrowest client it can, so the staff route (PrismaService) and
 * the client routes (the client-scoped client, where both tables are
 * CLIENT_READABLE) share one query. findFirst rather than findUnique on the
 * singleton, because client scope refuses nothing that way and the table
 * only ever holds the one row.
 */
export interface ContactReader {
  acmeContact: {
    findFirst(args: { where: { id: string } }): Promise<{
      heading: string;
      subheading: string;
      hours: string;
      office: string;
      updatedAt: Date;
      updatedByName: string;
    } | null>;
  };
  contactPoint: {
    findMany(args: {
      orderBy: { position: "asc" };
      select: { kind: true; label: true; value: true };
    }): Promise<{ kind: "phone" | "whatsapp" | "email"; label: string; value: string }[]>;
  };
}

/** The id of the one row. */
export const ACME_CONTACT_ID = "acme";

/**
 * Acme's contact details, or empty fields when the row is missing (a database
 * that has not been migrated or seeded). `forStaff` adds who saved last;
 * clients never see a staff member's name from here.
 */
export async function readAcmeContact(
  db: ContactReader,
  { forStaff }: { forStaff: boolean },
): Promise<AcmeContact> {
  const [row, points] = await Promise.all([
    db.acmeContact.findFirst({ where: { id: ACME_CONTACT_ID } }),
    db.contactPoint.findMany({
      orderBy: { position: "asc" },
      select: { kind: true, label: true, value: true },
    }),
  ]);

  return {
    heading: row?.heading ?? "",
    subheading: row?.subheading ?? "",
    hours: row?.hours ?? "",
    office: row?.office ?? "",
    points,
    ...(forStaff && row
      ? {
          updatedAt: row.updatedAt.toISOString(),
          ...(row.updatedByName ? { updatedByName: row.updatedByName } : {}),
        }
      : {}),
  };
}

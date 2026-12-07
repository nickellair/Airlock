import { changedBy } from "../../common/staff/staff-context.js";
import { changed, type Importer, type RowVerdict } from "../importer.js";
import { cleanText } from "../normalise.js";

interface AddressValues {
  clientCode: string;
  label: string;
  /** Acme's ship-to code. Blank for most rows. */
  code: string;
  line: string;
  area: string;
  siteContact: string;
  phone: string;
}

interface Loaded {
  clientIdByCode: Map<string, string>;
  /** "clientCode::label" to the current values. */
  existing: Map<string, {
    id: string; label: string; code: string | null; line: string; area: string;
    siteContact: string; phone: string; removedAt: Date | null;
  }>;
}

const keyOf = (clientCode: string, label: string) =>
  `${clientCode}::${label.toLowerCase()}`;

/**
 * The Delivery addresses import, matched on client code plus label.
 *
 * That match key is why `addAddress` revives a soft-deleted row rather than
 * inserting a second one: a branch Acme removed and later re-imports has to
 * come back as the same row with its history intact, because imports never
 * delete and never duplicate.
 */
export const addressesImporter: Importer<AddressValues, Loaded> = {
  kind: "addresses",

  columns: {
    clientCode: ["Client code", "Code"],
    label: ["Label", "Branch", "Branch name"],
    // Not "Code": that is already this sheet's word for the CLIENT code, and
    // taking it would silently repoint every file Acme has already sent.
    // Additive aliases only, which is what decision D2 asks for.
    code: ["Address code", "Ship-to code", "Ship-to"],
    line: ["Address line", "Address", "Line"],
    area: ["Area"],
    siteContact: ["Site contact", "Contact"],
    phone: ["Phone"],
  },

  required: ["clientCode", "label", "line"],

  template: {
    header: [
      "Client code",
      "Label",
      "Address code",
      "Address line",
      "Area",
      "Site contact",
      "Phone",
    ],
    // The second example leaves the address code blank, because most of Acme's
    // own ship-to rows do and the template should not imply it is required.
    examples: [
      ["GLC-B-0001", "Karama", "GC10002-01", "Shop 4, Al Karama", "Karama", "Kitchen manager", "+971 4 111 2222"],
      ["GLC-B-0001", "Al Barsha 2", "", "Unit 12, Al Barsha 2", "Al Barsha", "Chef", "+971 4 333 4444"],
    ],
  },

  parse(values) {
    const clientCode = cleanText(values.clientCode).toUpperCase();
    const label = cleanText(values.label);
    const line = cleanText(values.line);
    const display = [clientCode, label].filter(Boolean).join(" · ") || "(blank row)";

    if (!clientCode) return { ok: false, reason: "Client code is missing", label: display };
    if (!label) return { ok: false, reason: "Label is missing", label: display };
    if (!line) return { ok: false, reason: "Address line is missing", label: display };

    return {
      ok: true,
      key: keyOf(clientCode, label),
      label: display,
      values: {
        clientCode,
        label,
        code: cleanText(values.code),
        line,
        area: cleanText(values.area),
        siteContact: cleanText(values.siteContact),
        phone: cleanText(values.phone),
      },
    };
  },

  async load(prisma, rows) {
    const codes = [...new Set(rows.map((row) => row.clientCode))];
    const clients = await prisma.client.findMany({
      where: { code: { in: codes } },
      select: {
        id: true,
        code: true,
        addresses: {
          select: {
            id: true, label: true, code: true, line: true, area: true,
            siteContact: true, phone: true, removedAt: true,
          },
        },
      },
    });

    const existing = new Map<string, Loaded["existing"] extends Map<string, infer V> ? V : never>();
    for (const client of clients) {
      for (const address of client.addresses) {
        existing.set(keyOf(client.code, address.label), address);
      }
    }

    return {
      clientIdByCode: new Map(clients.map((client) => [client.code, client.id])),
      existing,
    };
  },

  diff(values, loaded): RowVerdict {
    if (!loaded.clientIdByCode.has(values.clientCode)) {
      return {
        verdict: "needsAttention",
        changes: [],
        reason: `Unknown client code ${values.clientCode}`,
      };
    }

    const existing = loaded.existing.get(keyOf(values.clientCode, values.label));
    if (!existing) return { verdict: "new", changes: [] };

    const changes = [
      ...changed("Address code", existing.code ?? "", values.code),
      ...changed("Address line", existing.line, values.line),
      ...changed("Area", existing.area, values.area),
      ...changed("Site contact", existing.siteContact, values.siteContact),
      ...changed("Phone", existing.phone, values.phone),
    ];

    // A removed branch coming back is a change even when nothing else moved.
    if (existing.removedAt) {
      return {
        verdict: "updated",
        changes: [...changes, { field: "Address", from: "Removed", to: "Active" }],
      };
    }

    return changes.length === 0
      ? { verdict: "unchanged", changes: [] }
      : { verdict: "updated", changes };
  },

  async apply(prisma, rows, staff) {
    const codes = [...new Set(rows.map((row) => row.clientCode))];
    const clients = await prisma.client.findMany({
      where: { code: { in: codes } },
      select: { id: true, code: true },
    });
    const clientIdByCode = new Map(clients.map((client) => [client.code, client.id]));

    for (const values of rows) {
      const clientId = clientIdByCode.get(values.clientCode);
      if (!clientId) continue;

      const fields = {
        label: values.label,
        code: values.code || null,
        line: values.line,
        area: values.area,
        siteContact: values.siteContact,
        phone: values.phone,
      };

      await prisma.$transaction(async (tx) => {
        const address = await tx.address.upsert({
          where: { clientId_label: { clientId, label: values.label } },
          // An import never deletes, so it always clears a removal.
          create: { clientId, ...fields },
          update: { ...fields, removedAt: null },
          select: { id: true },
        });

        const latest = await tx.addressVersion.findFirst({
          where: { addressId: address.id },
          orderBy: { version: "desc" },
          select: { version: true },
        });

        await tx.addressVersion.create({
          data: {
            addressId: address.id,
            version: (latest?.version ?? 0) + 1,
            change: latest ? "updated" : "created",
            ...fields,
            ...changedBy(staff),
          },
        });
      });
    }
  },
};

import { clientCodeSchema } from "@app/contracts";
import { changed, type Importer, type RowVerdict } from "../importer.js";
import { cleanText } from "../normalise.js";

interface ClientValues {
  code: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  paymentTerms: string;
  accountManagerEmail: string;
  status: "active" | "inactive";
}

interface Loaded {
  byCode: Map<string, {
    code: string; name: string; contactName: string; email: string;
    phone: string; paymentTerms: string; status: string;
    accountManagerId: string | null;
  }>;
  /** Email to the client code holding it, for the "already used" reason. */
  codeByEmail: Map<string, string>;
  /** Account manager email to staff id. */
  staffByEmail: Map<string, string>;
}

/**
 * The Clients import: bulk onboarding, matched on client code.
 *
 * Email is globally unique, so the interesting failure is an email that
 * belongs to a *different* client — the spec names that reason exactly:
 * "Email already used by another client".
 *
 * The welcome-email tick-box the spec describes is not here. Nothing can send
 * an email yet, and a flag that silently does nothing is worse than its
 * absence; it arrives with the auth phase, which is what brings the mailer.
 */
export const clientsImporter: Importer<ClientValues, Loaded> = {
  kind: "clients",

  columns: {
    code: ["Client code", "Code"],
    name: ["Company name", "Name", "Client"],
    contactName: ["Contact name", "Contact"],
    email: ["Email"],
    phone: ["Phone"],
    paymentTerms: ["Payment terms", "Terms"],
    accountManagerEmail: ["Account manager email", "Account manager"],
    status: ["Status"],
  },

  required: ["code", "name", "email"],

  template: {
    header: [
      "Client code", "Company name", "Contact name", "Email", "Phone",
      "Payment terms", "Account manager email", "Status",
    ],
    examples: [
      ["GLC-B-0001", "Copper Pot Kitchen", "Alex Morgan", "orders@copperpotkitchen.invalid", "+971 4 123 4567", "30 days from invoice", "alex@acmefoods.example", "active"],
      ["TST-N-0001", "New Client LLC", "Sara Khan", "orders@newclient.invalid", "+971 4 765 4321", "Cash on delivery", "", "active"],
    ],
  },

  parse(values) {
    const code = cleanText(values.code).toUpperCase();
    const name = cleanText(values.name);
    const email = cleanText(values.email).toLowerCase();
    const label = [code, name].filter(Boolean).join(" · ") || "(blank row)";

    const parsedCode = clientCodeSchema.safeParse(code);
    if (!parsedCode.success) {
      return {
        ok: false,
        reason: code ? `"${code}" is not a client code` : "Client code is missing",
        label,
      };
    }

    if (!name) return { ok: false, reason: "Company name is missing", label };
    if (!email.includes("@")) {
      return { ok: false, reason: "Email is missing or not an email", label };
    }

    return {
      ok: true,
      key: code,
      label,
      values: {
        code,
        name,
        contactName: cleanText(values.contactName),
        email,
        phone: cleanText(values.phone),
        paymentTerms: cleanText(values.paymentTerms),
        accountManagerEmail: cleanText(values.accountManagerEmail).toLowerCase(),
        status:
          cleanText(values.status).toLowerCase() === "inactive"
            ? "inactive"
            : "active",
      },
    };
  },

  async load(prisma, rows) {
    const [clients, staff] = await Promise.all([
      prisma.client.findMany({
        select: {
          code: true, name: true, contactName: true, email: true, phone: true,
          paymentTerms: true, status: true, accountManagerId: true,
        },
      }),
      prisma.staff.findMany({
        where: {
          email: {
            in: rows.map((row) => row.accountManagerEmail).filter(Boolean),
          },
        },
        select: { id: true, email: true },
      }),
    ]);

    return {
      byCode: new Map(clients.map((client) => [client.code, client])),
      codeByEmail: new Map(
        clients.map((client) => [client.email.toLowerCase(), client.code]),
      ),
      staffByEmail: new Map(
        staff.map((member) => [member.email.toLowerCase(), member.id]),
      ),
    };
  },

  diff(values, loaded): RowVerdict {
    const owner = loaded.codeByEmail.get(values.email);
    if (owner && owner !== values.code) {
      return {
        verdict: "needsAttention",
        changes: [],
        reason: `Email already used by another client (${owner})`,
      };
    }

    if (values.accountManagerEmail && !loaded.staffByEmail.has(values.accountManagerEmail)) {
      return {
        verdict: "needsAttention",
        changes: [],
        reason: `No Acme staff member with the email ${values.accountManagerEmail}`,
      };
    }

    const existing = loaded.byCode.get(values.code);
    if (!existing) return { verdict: "new", changes: [] };

    const managerId = values.accountManagerEmail
      ? (loaded.staffByEmail.get(values.accountManagerEmail) ?? null)
      : existing.accountManagerId;

    const changes = [
      ...changed("Company name", existing.name, values.name),
      ...changed("Contact name", existing.contactName, values.contactName),
      ...changed("Email", existing.email, values.email),
      ...changed("Phone", existing.phone, values.phone),
      ...changed("Payment terms", existing.paymentTerms, values.paymentTerms),
      ...changed("Status", existing.status, values.status),
      ...changed("Account manager", existing.accountManagerId, managerId),
    ];

    return changes.length === 0
      ? { verdict: "unchanged", changes: [] }
      : { verdict: "updated", changes };
  },

  async apply(prisma, rows) {
    const emails = rows.map((row) => row.accountManagerEmail).filter(Boolean);
    const staff = await prisma.staff.findMany({
      where: { email: { in: emails } },
      select: { id: true, email: true },
    });
    const staffByEmail = new Map(
      staff.map((member) => [member.email.toLowerCase(), member.id]),
    );

    for (const values of rows) {
      const accountManagerId = values.accountManagerEmail
        ? (staffByEmail.get(values.accountManagerEmail) ?? null)
        : null;

      const data = {
        name: values.name,
        contactName: values.contactName,
        email: values.email,
        phone: values.phone,
        paymentTerms: values.paymentTerms,
        status: values.status,
        accountManagerId,
      };

      await prisma.client.upsert({
        where: { code: values.code },
        create: { code: values.code, ...data },
        update: data,
      });
    }
  },
};

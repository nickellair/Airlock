import { z } from "zod";
import { emailSchema } from "./auth.js";
import type { Role } from "./staff.js";

/**
 * Acme's own contact details: what the app's Contact Acme screen and the Acme
 * Assistant's contact card show (decision log, 11 Dec 2026).
 *
 * One set for every client, set by an Administrator in the admin panel. The
 * ways to reach Acme are a labelled, ordered list rather than fixed fields, so
 * Acme can add a second WhatsApp line without a code change (D2).
 *
 * Read and write shapes differ on purpose, as SO numbers do: a write is held
 * to the format rules below, a read accepts whatever is stored, so tightening
 * a rule later never stops the app from showing details saved under the old
 * one.
 */

export const contactPointKindSchema = z.enum(["phone", "whatsapp", "email"]);
export type ContactPointKind = z.infer<typeof contactPointKindSchema>;

export const CONTACT_POINT_KIND_LABELS: Record<ContactPointKind, string> = {
  phone: "Phone",
  whatsapp: "WhatsApp",
  email: "Email",
};

/** At most this many ways to reach Acme. A list longer than this is a directory. */
export const MAX_CONTACT_POINTS = 12;

export const CONTACT_LABEL_MAX = 40;

const PHONE_MESSAGE = "Use the international format, such as +971 50 555 0100";

/**
 * A phone or WhatsApp number in international format: a plus, then 8 to 15
 * digits, with spaces allowed for reading. WhatsApp needs the country code,
 * because a wa.me link is built from the digits alone.
 */
export function isInternationalPhone(value: string): boolean {
  if (!/^\+[\d ]+$/.test(value)) return false;
  const digits = value.replace(/\D/g, "").length;
  return digits >= 8 && digits <= 15;
}

/** A contact point as stored. */
export const contactPointSchema = z.object({
  kind: contactPointKindSchema,
  /** What it is for, such as "Orders desk". Shown above the number. */
  label: z.string(),
  /** The number or address, as the Administrator typed it. */
  value: z.string(),
});
export type ContactPoint = z.infer<typeof contactPointSchema>;

/** A contact point as an Administrator saves it, held to its kind's format. */
export const contactPointInputSchema = z
  .object({
    kind: contactPointKindSchema,
    label: z
      .string()
      .trim()
      .min(1, "Give it a label, such as Orders desk")
      .max(CONTACT_LABEL_MAX, `Keep the label to ${CONTACT_LABEL_MAX} characters`),
    value: z.string().trim().min(1, "Enter the number or address"),
  })
  .superRefine((point, ctx) => {
    if (point.value === "") return;
    if (point.kind === "email") {
      if (!emailSchema.safeParse(point.value).success) {
        ctx.addIssue({ code: "custom", path: ["value"], message: "Enter a valid email address" });
      }
      return;
    }
    if (!isInternationalPhone(point.value.replace(/\s+/g, " "))) {
      ctx.addIssue({ code: "custom", path: ["value"], message: PHONE_MESSAGE });
    }
  })
  .transform((point) => ({
    ...point,
    value:
      point.kind === "email"
        ? point.value.toLowerCase()
        : point.value.replace(/\s+/g, " "),
  }));
export type ContactPointInput = z.input<typeof contactPointInputSchema>;

const contactText = z.string().trim().max(120, "Keep it to 120 characters");

/** What an Administrator saves: PUT /contact. */
export const acmeContactInputSchema = z.object({
  /** The large line at the top of Contact Acme, such as "Acme Foods". */
  heading: contactText.min(1, "Enter a heading, such as Acme Foods"),
  /** The line under it. Empty hides it. */
  subheading: contactText.default(""),
  points: z
    .array(contactPointInputSchema)
    .max(MAX_CONTACT_POINTS, `Up to ${MAX_CONTACT_POINTS} ways to reach Acme`),
  /** Free text, such as "Sunday to Friday, 8:00 AM to 6:00 PM". Empty hides it. */
  hours: contactText.default(""),
  /** Free text. Empty hides it. */
  office: contactText.default(""),
});
export type AcmeContactInput = z.input<typeof acmeContactInputSchema>;
/** The same, after parsing: trimmed, defaults filled, values normalised. */
export type AcmeContactSave = z.output<typeof acmeContactInputSchema>;

/**
 * Acme's contact details as read: GET /contact for staff, GET /me/contact for
 * a client. Who saved last is for staff only; the client route leaves it out.
 */
export const acmeContactSchema = z.object({
  heading: z.string(),
  subheading: z.string(),
  points: z.array(contactPointSchema),
  hours: z.string(),
  office: z.string(),
  updatedAt: z.string().optional(),
  updatedByName: z.string().optional(),
});
export type AcmeContact = z.infer<typeof acmeContactSchema>;

/**
 * The link a contact point opens: the dialler, a WhatsApp chat, or a new
 * email. WhatsApp's wa.me takes digits only, with no plus, and opens an
 * empty chat: the client writes the first message (D4).
 */
export function contactHref(point: Pick<ContactPoint, "kind" | "value">): string {
  const digits = point.value.replace(/\D/g, "");
  switch (point.kind) {
    case "phone":
      return `tel:+${digits}`;
    case "whatsapp":
      return `https://wa.me/${digits}`;
    case "email":
      return `mailto:${point.value.trim()}`;
  }
}

/**
 * Who may change Acme's contact details. A role rule, as credit limits are: a
 * wrong number reaches every client at once (D1).
 */
export const MAY_EDIT_ACME_CONTACT: ReadonlySet<Role> = new Set<Role>(["Administrator"]);

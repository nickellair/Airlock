import { describe, expect, it } from "vitest";
import {
  MAX_CONTACT_POINTS,
  contactHref,
  contactPointInputSchema,
  acmeContactInputSchema,
} from "./acme-contact.js";

const ok = (kind: "phone" | "whatsapp" | "email", value: string) =>
  contactPointInputSchema.safeParse({ kind, label: "Orders desk", value }).success;

describe("contact points", () => {
  it("accepts international phone and WhatsApp numbers", () => {
    expect(ok("whatsapp", "+971 50 555 0100")).toBe(true);
    expect(ok("phone", "+97145550101")).toBe(true);
  });

  it("refuses a number without its country code, or with letters", () => {
    expect(ok("whatsapp", "050 555 0100")).toBe(false);
    expect(ok("whatsapp", "+971 50 CALL")).toBe(false);
    expect(ok("phone", "+971 4")).toBe(false);
    expect(ok("phone", "+1234567890123456")).toBe(false);
  });

  it("accepts an email and lowercases it, and refuses one that is not", () => {
    const parsed = contactPointInputSchema.parse({
      kind: "email",
      label: "Orders",
      value: " Orders@acmefoods.example ",
    });
    expect(parsed.value).toBe("orders@acmefoods.example");
    expect(ok("email", "orders at acme")).toBe(false);
  });

  it("collapses runs of spaces in a number", () => {
    const parsed = contactPointInputSchema.parse({
      kind: "phone",
      label: "Main line",
      value: "+971  4   555 0101",
    });
    expect(parsed.value).toBe("+971 4 555 0101");
  });

  it("puts a format error on the value, and a missing label on the label", () => {
    const result = contactPointInputSchema.safeParse({ kind: "whatsapp", label: " ", value: "12" });
    expect(result.success).toBe(false);
    const paths = result.error?.issues.map((issue) => issue.path.join("."));
    expect(paths).toEqual(expect.arrayContaining(["label", "value"]));
  });
});

describe("contact links", () => {
  it("opens WhatsApp with digits only, and the dialler with a plus", () => {
    expect(contactHref({ kind: "whatsapp", value: "+971 50 555 0100" })).toBe(
      "https://wa.me/971505550100",
    );
    expect(contactHref({ kind: "phone", value: "+971 4 555 0101" })).toBe("tel:+97145550101");
    expect(contactHref({ kind: "email", value: "orders@acmefoods.example" })).toBe(
      "mailto:orders@acmefoods.example",
    );
  });
});

describe("Acme's contact details", () => {
  const point = { kind: "whatsapp", label: "Orders desk", value: "+971 50 555 0100" } as const;

  it("needs a heading and defaults the optional lines to empty", () => {
    expect(acmeContactInputSchema.safeParse({ heading: "", points: [] }).success).toBe(false);
    expect(acmeContactInputSchema.parse({ heading: "Acme Foods", points: [] })).toMatchObject({
      subheading: "",
      hours: "",
      office: "",
    });
  });

  it(`allows up to ${MAX_CONTACT_POINTS} ways to reach Acme`, () => {
    const many = (n: number) => ({ heading: "Acme", points: Array.from({ length: n }, () => point) });
    expect(acmeContactInputSchema.safeParse(many(MAX_CONTACT_POINTS)).success).toBe(true);
    expect(acmeContactInputSchema.safeParse(many(MAX_CONTACT_POINTS + 1)).success).toBe(false);
  });
});

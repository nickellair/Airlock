import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AcmeContact } from "@app/contracts";

const store = new Map<string, string>();
vi.mock("expo-secure-store", () => ({
  setItemAsync: async (key: string, value: string) => void store.set(key, value),
  getItemAsync: async (key: string) => store.get(key) ?? null,
}));

const { readSavedAcmeContact, saveAcmeContact } = await import("./saved-contact");

const contact: AcmeContact = {
  heading: "Acme Foods",
  subheading: "",
  points: [{ kind: "whatsapp", label: "Orders desk", value: "+971 50 555 0100" }],
  hours: "",
  office: "",
};

describe("the saved copy of Acme's contact details", () => {
  beforeEach(() => store.clear());

  it("reads back what was saved", async () => {
    await saveAcmeContact(contact);
    expect(await readSavedAcmeContact()).toEqual(contact);
  });

  it("is empty before anything was saved", async () => {
    expect(await readSavedAcmeContact()).toBeNull();
  });

  it("ignores a copy that no longer fits the shape", async () => {
    store.set("acme.contact.saved", JSON.stringify({ points: "not a list" }));
    expect(await readSavedAcmeContact()).toBeNull();
    store.set("acme.contact.saved", "{not json");
    expect(await readSavedAcmeContact()).toBeNull();
  });
});

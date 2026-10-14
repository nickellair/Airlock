import { beforeEach, describe, expect, it } from "vitest";
import { getClient, listApprovedProducts, listClients } from "./clients";
import {
  addAddress,
  addApprovedProducts,
  addClient,
  removeAddress,
  removeApprovedProduct,
  setApprovedPrice,
} from "./clients.mutations";
import { reseed } from "./mock/db";

beforeEach(() => {
  reseed();
});

const draft = {
  code: "C-TEST-001",
  name: "Test Caterers",
  contactName: "Sam",
  email: "orders@testcaterers.example",
  phone: "+971 4 000 0000",
  paymentTerms: "30 days from invoice",
  addresses: [
    {
      label: "Main Kitchen",
      line: "Somewhere 1",
      area: "Dubai",
      siteContact: "Chef",
      phone: "+971 4 000 0001",
    },
  ],
};

describe("addClient", () => {
  it("creates a client keyed by its client code", async () => {
    const result = await addClient(draft);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // The code is the identifier Acme already uses and imports match on it, so
    // it is the id too — no array-length counters that repeat after a delete.
    expect(result.id).toBe("C-TEST-001");

    const client = await getClient(result.id);
    expect(client?.status).toBe("active");
    expect(client?.addresses).toHaveLength(1);
    expect(client?.addresses.at(0)?.id).toBe("C-TEST-001-A01");
  });

  it("rejects a duplicate client code regardless of case", async () => {
    const result = await addClient({ ...draft, code: "c-cpk-001" });
    expect(result).toEqual({ ok: false, reason: "code-taken" });
  });

  it("rejects an email another client already uses", async () => {
    const existing = await getClient("C-CPK-001");
    const result = await addClient({
      ...draft,
      email: existing?.email ?? "",
    });
    expect(result).toEqual({ ok: false, reason: "email-taken" });
  });

  it("leaves the existing clients untouched on failure", async () => {
    const before = await listClients({ page: 1 });
    await addClient({ ...draft, code: "c-cpk-001" });
    expect((await listClients({ page: 1 })).total).toBe(before.total);
  });
});

describe("addresses", () => {
  it("numbers a new branch above the highest existing one", async () => {
    const before = await getClient("C-SFB-001");
    const result = await addAddress("C-SFB-001", {
      label: "Second Kitchen",
      line: "Elsewhere 2",
      area: "",
      siteContact: "",
      phone: "",
    });

    expect(result.ok).toBe(true);
    const after = await getClient("C-SFB-001");
    expect(after?.addresses).toHaveLength((before?.addresses.length ?? 0) + 1);
    expect(after?.addresses.at(-1)?.id).toBe("C-SFB-001-A02");
  });

  it("does not reuse an id after a removal", async () => {
    // The prototype derived ids from array length, so removing one and adding
    // another produced two addresses with the same id.
    await addAddress("C-SFB-001", {
      label: "Second",
      line: "x",
      area: "",
      siteContact: "",
      phone: "",
    });
    const second = (await getClient("C-SFB-001"))?.addresses.at(-1);
    await removeAddress("C-SFB-001", second?.id ?? "");

    await addAddress("C-SFB-001", {
      label: "Third",
      line: "y",
      area: "",
      siteContact: "",
      phone: "",
    });

    const client = await getClient("C-SFB-001");
    const ids = client?.addresses.map((address) => address.id) ?? [];
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.at(-1)).toBe("C-SFB-001-A02");
  });
});

describe("approved range", () => {
  it("flags a price that differs from the product's base price", async () => {
    const { rows } = await listApprovedProducts("C-CPK-001", { page: 1 });
    const row = rows.at(0);
    if (!row) throw new Error("Need an approved product");

    await setApprovedPrice("C-CPK-001", row.productId, {
      clientPriceFils: row.basePriceFils + 500,
    });

    const after = await listApprovedProducts("C-CPK-001", { page: 1 });
    const updated = after.rows.find((item) => item.productId === row.productId);
    expect(updated?.clientPriceFils).toBe(row.basePriceFils + 500);
    expect(updated?.isCustomPrice).toBe(true);
  });

  it("does not flag a price equal to the base price", async () => {
    const { rows } = await listApprovedProducts("C-CPK-001", { page: 1 });
    const row = rows.at(0);
    if (!row) throw new Error("Need an approved product");

    await setApprovedPrice("C-CPK-001", row.productId, {
      clientPriceFils: row.basePriceFils,
    });

    const after = await listApprovedProducts("C-CPK-001", { page: 1 });
    expect(
      after.rows.find((item) => item.productId === row.productId)
        ?.isCustomPrice,
    ).toBe(false);
  });

  it("skips products the client already has rather than duplicating", async () => {
    const before = await listApprovedProducts("C-SFB-001", { page: 1 });
    const existing = before.rows.at(0);
    if (!existing) throw new Error("Need an approved product");

    await addApprovedProducts("C-SFB-001", [
      { productId: existing.productId, clientPriceFils: 9999 },
    ]);

    const after = await listApprovedProducts("C-SFB-001", { page: 1 });
    expect(after.total).toBe(before.total);
    // The original price must survive — adding is not a way to overwrite.
    expect(
      after.rows.find((item) => item.productId === existing.productId)
        ?.clientPriceFils,
    ).toBe(existing.clientPriceFils);
  });

  it("removes a product from one client without touching another", async () => {
    const sfb = await listApprovedProducts("C-SFB-001", { page: 1 });
    const shared = sfb.rows.at(0);
    if (!shared) throw new Error("Need an approved product");

    const cpkBefore = await listApprovedProducts("C-CPK-001", { page: 1 });

    await removeApprovedProduct("C-SFB-001", shared.productId);

    expect((await listApprovedProducts("C-SFB-001", { page: 1 })).total).toBe(
      sfb.total - 1,
    );
    expect((await listApprovedProducts("C-CPK-001", { page: 1 })).total).toBe(
      cpkBefore.total,
    );
  });
});

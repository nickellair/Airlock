import { beforeEach, describe, expect, it } from "vitest";
import { getProduct, listProducts } from "./products";
import {
  addProduct,
  setProductStatus,
  updateProduct,
  type ProductInput,
} from "./products.mutations";
import { reseed } from "./mock/db";

beforeEach(() => {
  reseed();
});

const draft: ProductInput = {
  code: "TEST0001",
  name: "Test Product",
  division: "Acme Gourmet",
  category: "Canned",
  packing: "1 x 1kg",
  unit: "carton",
  basePriceFils: 17200,
  status: "active",
};

describe("addProduct", () => {
  it("adds a product and makes it findable", async () => {
    const result = await addProduct(draft);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const product = await getProduct(result.id);
    expect(product?.code).toBe("TEST0001");
    expect(product?.basePriceFils).toBe(17200);
    // Nobody can order it until a client's range includes it.
    expect(product?.clientCount).toBe(0);
  });

  it("rejects a code another product already uses", async () => {
    const { rows } = await listProducts({ page: 1 });
    const existing = rows.at(0);

    const result = await addProduct({
      ...draft,
      code: existing?.code.toLowerCase() ?? "",
    });

    expect(result).toEqual({ ok: false, reason: "code-taken" });
  });
});

describe("updateProduct", () => {
  it("rejects a code that would collide", async () => {
    const { rows } = await listProducts({ page: 1 });
    const [first, second] = rows;
    if (!first || !second) throw new Error("Need two fixture products");

    const result = await updateProduct(first.id, {
      ...draft,
      code: second.code,
    });

    expect(result).toEqual({ ok: false, reason: "code-taken" });
  });

  it("keeps its own code when nothing else changed", async () => {
    const { rows } = await listProducts({ page: 1 });
    const product = rows.at(0);
    if (!product) throw new Error("Need a fixture product");

    const result = await updateProduct(product.id, {
      ...draft,
      code: product.code,
      name: "Renamed",
    });

    expect(result.ok).toBe(true);
    expect((await getProduct(product.id))?.name).toBe("Renamed");
  });
});

describe("setProductStatus", () => {
  it("hides a product without removing it", async () => {
    const { rows, total } = await listProducts({ page: 1 });
    const product = rows.at(0);
    if (!product) throw new Error("Need a fixture product");

    await setProductStatus(product.id, "inactive");

    // Still there — the spec requires past orders keep working, so products
    // are deactivated rather than deleted. There is no delete function.
    expect((await getProduct(product.id))?.status).toBe("inactive");
    expect((await listProducts({ page: 1 })).total).toBe(total);
    expect((await listProducts({ page: 1, status: "inactive" })).total).toBe(1);
  });
});

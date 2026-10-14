import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { APPROVED, CLIENTS, ORDERS, PRODUCTS, STAFF } from "./fixtures";

/**
 * The cheapest useful test in the app.
 *
 * Importing ./fixtures already parses every JSON file through the contract
 * schemas, so simply loading this file catches generator drift and contract
 * drift. The assertions below add the things a schema cannot check: that
 * relations resolve, codes are unique, and referenced images were copied.
 */

const PUBLIC_DIR = path.resolve(import.meta.dirname, "../../../../public");

describe("fixtures", () => {
  it("loaded a realistic amount of data", () => {
    // Guards against a generator that silently emits an empty array.
    expect(PRODUCTS.length).toBeGreaterThan(200);
    expect(APPROVED.length).toBeGreaterThan(200);
    expect(CLIENTS).toHaveLength(2);
    expect(ORDERS.length).toBeGreaterThan(0);
    expect(STAFF.length).toBeGreaterThan(0);
  });

  it("has unique product and client codes", () => {
    expect(new Set(PRODUCTS.map((p) => p.code)).size).toBe(PRODUCTS.length);
    expect(new Set(PRODUCTS.map((p) => p.id)).size).toBe(PRODUCTS.length);
    expect(new Set(CLIENTS.map((c) => c.code)).size).toBe(CLIENTS.length);
  });

  it("resolves every approved line to a real product and client", () => {
    const productIds = new Set(PRODUCTS.map((p) => p.id));
    const clientIds = new Set(CLIENTS.map((c) => c.id));

    for (const item of APPROVED) {
      expect(productIds, `product ${item.productId}`).toContain(item.productId);
      expect(clientIds, `client ${item.clientId}`).toContain(item.clientId);
    }
  });

  it("resolves every order to a real client, address and products", () => {
    const productIds = new Set(PRODUCTS.map((p) => p.id));

    for (const order of ORDERS) {
      const client = CLIENTS.find((c) => c.id === order.clientId);
      expect(client, `client for ${order.reference}`).toBeDefined();
      expect(
        client?.addresses.some((a) => a.id === order.addressId),
        `address ${order.addressId} on ${order.reference}`,
      ).toBe(true);

      for (const line of order.lines) {
        expect(productIds, `${order.reference} line`).toContain(line.productId);
      }
    }
  });

  it("stores all money as non-negative integers (fils, never floats)", () => {
    for (const product of PRODUCTS) {
      expect(Number.isInteger(product.basePriceFils)).toBe(true);
      expect(product.basePriceFils).toBeGreaterThanOrEqual(0);
    }
    for (const item of APPROVED) {
      expect(Number.isInteger(item.clientPriceFils)).toBe(true);
    }
  });

  it("has every referenced image present in public/", () => {
    const urls = new Set(
      PRODUCTS.map((product) => product.imageUrl).filter(
        (url): url is string => Boolean(url),
      ),
    );

    const missing = [...urls].filter(
      (url) => !existsSync(path.join(PUBLIC_DIR, url)),
    );

    // If this fails, run: pnpm --filter admin fixtures
    expect(missing).toEqual([]);
  });

  it("carries no picklist or invoice fields (decision D6)", () => {
    const serialised = JSON.stringify(ORDERS).toLowerCase();
    expect(serialised).not.toContain("picklist");
    expect(serialised).not.toContain("invoice");
  });
});

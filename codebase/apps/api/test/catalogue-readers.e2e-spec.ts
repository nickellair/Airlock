import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_PERMISSIONS, type Role } from "@app/contracts";
import type { StaffContext } from "../src/common/staff/staff-context.js";
import { prisma } from "./prisma-test-client.js";
import { ACTING, startApp } from "./test-app.js";

/**
 * Who may look at the catalogue (CATALOGUE_READERS).
 *
 * Each account holds exactly its role's default switches. A default Sales
 * account has Manage Pricing and not Manage Products, which is the account
 * that found the bug: the product list answered it while the division tabs,
 * the category filter and the dashboard's catalogue card refused it, and the
 * refusals took the Products screen and the dashboard down. A default
 * Operations account has neither, and is refused all of it.
 */
describe("catalogue readers", () => {
  const apps: INestApplication<App>[] = [];
  let sales: App;
  let operations: App;
  let productName = "";

  async function as(role: Role): Promise<App> {
    const acting = await prisma.staff.findUniqueOrThrow({
      where: { email: ACTING.email },
      select: { id: true, name: true },
    });
    const context: StaffContext = {
      staffId: acting.id,
      name: acting.name,
      role,
      permissions: DEFAULT_PERMISSIONS[role],
      divisions: null,
      sessionId: null,
      device: "Test harness",
      ip: "",
    };
    const { app, http } = await startApp({ as: context });
    apps.push(app);
    return http;
  }

  beforeAll(async () => {
    sales = await as("Sales");
    operations = await as("Operations");
    productName = (
      await prisma.product.findFirstOrThrow({ orderBy: { code: "asc" }, select: { name: true } })
    ).name;
  });

  afterAll(async () => {
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
  });

  const reads = [
    "/products",
    "/products/divisions",
    "/products/categories",
    "/dashboard/catalogue",
  ];

  it.each(reads)("lets a default Sales account read %s", async (path) => {
    await request(sales).get(path).expect(200);
  });

  it.each(reads)("refuses a default Operations account %s", async (path) => {
    await request(operations).get(path).expect(403);
  });

  it("still keeps editing to Manage Products", async () => {
    const product = await prisma.product.findFirstOrThrow({ select: { id: true } });
    await request(sales).get(`/products/${product.id}`).expect(403);
  });

  it("finds products in search for Sales and not for Operations", async () => {
    const hits = async (http: App) =>
      (await request(http).get("/search").query({ q: productName }).expect(200)).body as {
        group: string;
      }[];

    expect((await hits(sales)).some((hit) => hit.group === "Products")).toBe(true);
    expect((await hits(operations)).some((hit) => hit.group === "Products")).toBe(false);
  });

  // 15 Dec 2026: a client hit opens a client page, which needs Manage Clients,
  // so a default Operations account is offered none.
  it("finds clients in search for Sales and not for Operations", async () => {
    const client = await prisma.client.findFirstOrThrow({
      orderBy: { name: "asc" },
      select: { name: true },
    });
    const hits = async (http: App) =>
      (await request(http).get("/search").query({ q: client.name }).expect(200)).body as {
        group: string;
      }[];

    expect((await hits(sales)).some((hit) => hit.group === "Clients")).toBe(true);
    expect((await hits(operations)).some((hit) => hit.group === "Clients")).toBe(false);
  });
});

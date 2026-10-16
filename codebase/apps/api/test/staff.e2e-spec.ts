import { Logger } from "nestjs-pino";
import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_PERMISSIONS } from "@app/contracts";
import { AppModule } from "../src/app.module.js";
import { ApiExceptionFilter } from "../src/common/errors/api-exception.filter.js";
import { prisma } from "./prisma-test-client.js";

describe("staff accounts", () => {
  let app: INestApplication<App>;
  let http: App;
  const created: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new ApiExceptionFilter(app.get(Logger)));
    await app.init();
    http = app.getHttpServer();
  });

  afterAll(async () => {
    await prisma.staff.deleteMany({ where: { id: { in: created } } });
    await app.close();
    await prisma.$disconnect();
  });

  it("says who the request is acting as", async () => {
    const { body } = await request(http).get("/staff/me").expect(200);

    expect(body).toMatchObject({
      email: "sam@acmefoods.example",
      role: "Administrator",
    });
    // Derived from passwordSetAt, which is the one lossy direction between
    // the schema and the contract.
    expect(body.hasPassword).toBe(true);
  });

  it("lists the staff by name with a permission count", async () => {
    const { body } = await request(http).get("/staff").expect(200);

    expect(body).toHaveLength(3);
    expect(body.map((row: { name: string }) => row.name)).toEqual([
      "Sam Carter",
      "Jordan Lee",
      "Alex Morgan",
    ]);
    expect(body[0].permissionCount).toBe(6);
  });

  it("starts a new account on its role's defaults with no password", async () => {
    const { body } = await request(http)
      .post("/staff")
      .send({ name: "Test Staffer", email: "staff-test@acmefoods.example", role: "Sales" })
      .expect(201);
    created.push(body.id);

    const member = await request(http).get(`/staff/${body.id}`).expect(200);

    expect(member.body.permissions).toEqual(DEFAULT_PERMISSIONS.Sales);
    expect(member.body.hasPassword).toBe(false);
    expect(member.body.status).toBe("active");
  });

  it("refuses an email another account already uses", async () => {
    const { body } = await request(http)
      .post("/staff")
      .send({ name: "Clash", email: "sam@acmefoods.example", role: "Sales" })
      .expect(409);

    expect(body.error.code).toBe("conflict");
    expect(body.error.message).toContain("email");
  });

  /**
   * Changing a role must not silently reset the switches: they were set
   * deliberately, and an unrelated edit is how someone loses access without
   * anyone touching their permissions.
   */
  it("keeps the switches when the role changes", async () => {
    const id = created[0]!;

    await request(http)
      .patch(`/staff/${id}`)
      .send({
        name: "Test Staffer",
        email: "staff-test@acmefoods.example",
        role: "Operations",
        permissions: ["viewOrders", "managePricing"],
      })
      .expect(200);

    const { body } = await request(http).get(`/staff/${id}`).expect(200);

    expect(body.role).toBe("Operations");
    expect(body.permissions).toEqual(["viewOrders", "managePricing"]);
  });

  it("deactivates an account without deleting it", async () => {
    const id = created[0]!;

    await request(http)
      .patch(`/staff/${id}/status`)
      .send({ status: "inactive" })
      .expect(200);

    expect(await prisma.staff.count({ where: { id } })).toBe(1);

    const { body } = await request(http).get(`/staff/${id}`).expect(200);
    expect(body.status).toBe("inactive");
  });

  /** The spec is explicit, and a stale page must not lock the panel out. */
  it("refuses to let anyone deactivate themselves", async () => {
    const me = await request(http).get("/staff/me").expect(200);

    const { body } = await request(http)
      .patch(`/staff/${me.body.id}/status`)
      .send({ status: "inactive" })
      .expect(409);

    expect(body.error.message).toContain("your own account");

    const after = await request(http).get("/staff/me").expect(200);
    expect(after.body.status).toBe("active");
  });
});

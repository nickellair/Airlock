import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AcmeContact } from "@app/contracts";
import type { StaffContext } from "../src/common/staff/staff-context.js";
import { prisma } from "./prisma-test-client.js";
import { ACTING, startApp } from "./test-app.js";

/**
 * Acme's contact details (decision log, 11 Dec 2026).
 *
 * An Administrator saves them as one list; any staff member reads them; a
 * client reads them from /me/contact without who saved them. Every test puts
 * the seeded details back, because the app and the assistant suites read the
 * same single row.
 */
describe("Acme's contact details", () => {
  let app: INestApplication<App>;
  let http: App;
  let salesApp: INestApplication<App>;
  let sales: App;
  let clientApp: INestApplication<App>;
  let client: App;
  let sessionId = "";
  let seeded: AcmeContact;

  const saved = {
    heading: "Acme Foods",
    subheading: "Orders and accounts",
    points: [
      { kind: "whatsapp", label: "Orders desk", value: "+971  50 111 2222" },
      { kind: "email", label: "Accounts", value: "Accounts@acmefoods.example" },
      { kind: "phone", label: "Main line", value: "+971 4 555 0101" },
    ],
    hours: "",
    office: "Dubai Investment Park, Dubai, UAE",
  };

  beforeAll(async () => {
    ({ app, http } = await startApp());
    seeded = (await request(http).get("/contact").expect(200)).body;

    const admin = await prisma.staff.findUniqueOrThrow({
      where: { email: ACTING.email },
      select: { id: true, name: true },
    });
    const context: StaffContext = {
      staffId: admin.id,
      name: admin.name,
      role: "Sales",
      permissions: [
        "manageProducts", "manageClients", "managePricing",
        "viewOrders", "updateOrderStatus", "manageUsers",
      ],
      divisions: null,
      sessionId: null,
      device: "Test harness",
      ip: "",
    };
    ({ app: salesApp, http: sales } = await startApp({ as: context }));

    const sfbId = (await prisma.client.findUniqueOrThrow({ where: { code: "TST-B-0002" } })).id;
    sessionId = (
      await prisma.session.create({
        data: {
          tokenHash: `contact-e2e-${Date.now()}`,
          clientId: sfbId,
          expiresAt: new Date(Date.now() + 3_600_000),
        },
      })
    ).id;
    ({ app: clientApp, http: client } = await startApp({
      client: { clientId: sfbId, sessionId },
    }));
  });

  afterAll(async () => {
    await request(http)
      .put("/contact")
      .send({
        heading: seeded.heading,
        subheading: seeded.subheading,
        points: seeded.points,
        hours: seeded.hours,
        office: seeded.office,
      })
      .expect(200);
    await Promise.all([app.close(), salesApp.close(), clientApp.close()]);
    await prisma.session.deleteMany({ where: { id: sessionId } });
  });

  it("starts with the details the app used to carry", () => {
    expect(seeded.heading).toBe("Acme Foods");
    expect(seeded.points.map((point) => point.kind)).toEqual(["phone", "whatsapp", "email"]);
  });

  it("saves a new list in its new order, tidied, and says who saved it", async () => {
    const { body } = await request(http).put("/contact").send(saved).expect(200);

    expect(body.points).toEqual([
      { kind: "whatsapp", label: "Orders desk", value: "+971 50 111 2222" },
      { kind: "email", label: "Accounts", value: "accounts@acmefoods.example" },
      { kind: "phone", label: "Main line", value: "+971 4 555 0101" },
    ]);
    expect(body.hours).toBe("");
    expect(body.updatedByName).toBe(ACTING.name);

    const positions = await prisma.contactPoint.findMany({
      orderBy: { position: "asc" },
      select: { position: true },
    });
    expect(positions.map((row) => row.position)).toEqual([0, 1, 2]);
  });

  it("serves the same details to a client, without who saved them", async () => {
    const { body } = await request(client).get("/me/contact").expect(200);

    expect(body.points[0]).toEqual({
      kind: "whatsapp",
      label: "Orders desk",
      value: "+971 50 111 2222",
    });
    expect(body).not.toHaveProperty("updatedByName");
    expect(body).not.toHaveProperty("updatedAt");
  });

  it("refuses a WhatsApp number without its country code, and names the field", async () => {
    const { body } = await request(http)
      .put("/contact")
      .send({
        ...saved,
        points: [{ kind: "whatsapp", label: "Orders desk", value: "050 111 2222" }],
      })
      .expect(400);

    expect(JSON.stringify(body)).toContain("international format");
    const { body: after } = await request(http).get("/contact").expect(200);
    expect(after.points).toHaveLength(3);
  });

  it("lets Sales read them but not change them", async () => {
    await request(sales).get("/contact").expect(200);

    const { body } = await request(sales).put("/contact").send(saved).expect(403);
    expect(body.error.code).toBe("forbidden");
    expect(body.error.message).toContain("Administrator");
  });

  it("can be saved with no ways to reach Acme at all", async () => {
    const { body } = await request(http)
      .put("/contact")
      .send({ ...saved, points: [] })
      .expect(200);
    expect(body.points).toEqual([]);
  });
});

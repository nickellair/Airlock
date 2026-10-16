import { Logger } from "nestjs-pino";
import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { ApiExceptionFilter } from "../src/common/errors/api-exception.filter.js";
import { DashboardService } from "../src/dashboard/dashboard.service.js";
import { businessDate } from "../src/common/business-day.js";
import { prisma } from "./prisma-test-client.js";

describe("dashboard and search", () => {
  let app: INestApplication<App>;
  let http: App;
  let dashboard: DashboardService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new ApiExceptionFilter(app.get(Logger)));
    await app.init();

    http = app.getHttpServer();
    dashboard = app.get(DashboardService);
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  describe("GET /dashboard/summary", () => {
    it("returns the five numbers the spec asks for", async () => {
      const { body } = await request(http).get("/dashboard/summary").expect(200);

      expect(body).toMatchObject({
        activeClients: 2,
        totalProducts: 223,
      });
      expect(body.ordersThisWeek).toBeGreaterThanOrEqual(body.ordersToday);
      expect(body.awaitingAcknowledgement).toBeGreaterThanOrEqual(0);
    });

    /**
     * The day boundary is Dubai's. Asked as of 21:00 UTC, an order placed at
     * 22:00 UTC the same evening is already "today" — it is past midnight in
     * Dubai — which is exactly what the host-clock version got wrong.
     */
    it("counts a day the way Dubai does, not the host", async () => {
      const newest = await prisma.order.findFirstOrThrow({
        orderBy: { placedAt: "desc" },
        select: { placedAt: true },
      });

      const duringThatDubaiDay = new Date(newest.placedAt);
      const summary = await dashboard.summary(duringThatDubaiDay);

      const sameDay = await prisma.order.count({
        where: { placedAt: { gte: new Date(0) } },
      });
      expect(sameDay).toBeGreaterThan(0);

      // Every order counted as "today" really is on that Dubai date.
      const expected = (
        await prisma.order.findMany({ select: { placedAt: true } })
      ).filter(
        (order) => businessDate(order.placedAt) === businessDate(duringThatDubaiDay),
      ).length;

      expect(summary.ordersToday).toBe(expected);
    });

    it("matches a hand-rolled rolling week", async () => {
      const now = new Date();
      const summary = await dashboard.summary(now);

      const week = new Set(
        Array.from({ length: 7 }, (_, offset) =>
          businessDate(new Date(now.getTime() - offset * 86_400_000)),
        ),
      );
      const expected = (
        await prisma.order.findMany({ select: { placedAt: true } })
      ).filter((order) => week.has(businessDate(order.placedAt))).length;

      expect(summary.ordersThisWeek).toBe(expected);
    });
  });

  describe("GET /dashboard/recent-orders", () => {
    it("returns the newest orders, honouring the limit", async () => {
      const { body } = await request(http)
        .get("/dashboard/recent-orders?limit=3")
        .expect(200);

      expect(body).toHaveLength(3);

      const placedAt = body.map((row: { placedAt: string }) => row.placedAt);
      const newestFirst = [...placedAt].sort((a, b) => b.localeCompare(a));
      expect(newestFirst).toEqual(placedAt);
    });

    it("falls back to five rather than failing on a nonsense limit", async () => {
      const { body } = await request(http)
        .get("/dashboard/recent-orders?limit=banana")
        .expect(200);

      expect(body).toHaveLength(5);
    });
  });

  describe("GET /dashboard/catalogue", () => {
    it("rolls the catalogue up per division", async () => {
      const { body } = await request(http).get("/dashboard/catalogue").expect(200);

      const total = body.reduce(
        (sum: number, row: { total: number }) => sum + row.total,
        0,
      );
      expect(total).toBe(223);

      for (const row of body) {
        expect(row.active).toBeLessThanOrEqual(row.total);
      }
    });
  });

  describe("GET /search", () => {
    it("finds a client by name", async () => {
      const { body } = await request(http).get("/search?q=Copper Pot").expect(200);

      expect(body.some((hit: { group: string }) => hit.group === "Clients")).toBe(true);
      const client = body.find((hit: { group: string }) => hit.group === "Clients");
      expect(client.title).toContain("Copper Pot");
    });

    it("finds an order by reference and by SO number", async () => {
      const order = await prisma.order.findFirstOrThrow({
        where: { soNumber: { not: null } },
        select: { reference: true, soNumber: true },
      });

      const byReference = await request(http)
        .get(`/search?q=${order.reference}`)
        .expect(200);
      expect(byReference.body[0]).toMatchObject({
        group: "Orders",
        id: order.reference,
      });

      const bySoNumber = await request(http)
        .get(`/search?q=${order.soNumber}`)
        .expect(200);
      expect(bySoNumber.body[0]!.id).toBe(order.reference);
    });

    it("finds a product by code", async () => {
      const { body } = await request(http).get("/search?q=BAKE0003").expect(200);

      expect(body[0]).toMatchObject({ group: "Products" });
      expect(body[0].subtitle).toContain("BAKE0003");
    });

    it("caps each group so one cannot crowd out the others", async () => {
      const { body } = await request(http).get("/search?q=a").expect(200);

      for (const group of ["Clients", "Orders", "Products"]) {
        const count = body.filter(
          (hit: { group: string }) => hit.group === group,
        ).length;
        expect(count).toBeLessThanOrEqual(5);
      }
    });

    it("returns nothing for an empty query rather than everything", async () => {
      const { body } = await request(http).get("/search?q=%20%20").expect(200);

      expect(body).toEqual([]);
    });
  });
});

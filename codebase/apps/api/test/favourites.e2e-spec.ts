import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "./prisma-test-client.js";
import { startApp } from "./test-app.js";

/**
 * Favourites in the customer app (decision log, 7 Dec 2026 D4).
 *
 * Signed in as TST-B-0002. Every write is checked against the database as
 * well as the API, because the guarantee that matters is whose row it is.
 */
describe("favourites", () => {
  let app: INestApplication<App>;
  let http: App;
  let sfbId = "";
  let cpkId = "";
  let sessionId = "";
  /** Two products in Saltwater Fish Bar's range, and one that is not. */
  let mine: [string, string];
  let notMine = "";

  beforeAll(async () => {
    sfbId = (await prisma.client.findUniqueOrThrow({ where: { code: "TST-B-0002" } })).id;
    cpkId = (await prisma.client.findUniqueOrThrow({ where: { code: "TST-B-0001" } })).id;

    const approved = await prisma.approvedProduct.findMany({
      where: { clientId: sfbId },
      select: { productId: true },
      take: 2,
    });
    mine = [approved[0]!.productId, approved[1]!.productId];
    notMine = (
      await prisma.product.findFirstOrThrow({
        where: { approved: { none: { clientId: sfbId } } },
        select: { id: true },
      })
    ).id;

    sessionId = (
      await prisma.session.create({
        data: {
          tokenHash: `favourites-e2e-${Date.now()}`,
          clientId: sfbId,
          expiresAt: new Date(Date.now() + 3_600_000),
        },
      })
    ).id;

    ({ app, http } = await startApp({ client: { clientId: sfbId, sessionId } }));
  });

  afterEach(async () => {
    await prisma.clientFavourite.deleteMany({ where: { clientId: { in: [sfbId, cpkId] } } });
  });

  afterAll(async () => {
    await app.close();
    await prisma.session.deleteMany({ where: { id: sessionId } });
    await prisma.$disconnect();
  });

  it("starts empty, and lists what is marked, most recent first", async () => {
    expect((await request(http).get("/me/favourites").expect(200)).body).toEqual([]);

    await request(http).put(`/me/favourites/${mine[0]}`).expect(204);
    await request(http).put(`/me/favourites/${mine[1]}`).expect(204);

    const { body } = await request(http).get("/me/favourites").expect(200);
    expect(body).toEqual([mine[1], mine[0]]);
  });

  it("stores the favourite against the signed-in client and nobody else", async () => {
    await request(http).put(`/me/favourites/${mine[0]}`).expect(204);

    expect(await prisma.clientFavourite.count({ where: { clientId: sfbId } })).toBe(1);
    expect(await prisma.clientFavourite.count({ where: { clientId: cpkId } })).toBe(0);
  });

  it("marks once, however many times it is asked", async () => {
    await request(http).put(`/me/favourites/${mine[0]}`).expect(204);
    await request(http).put(`/me/favourites/${mine[0]}`).expect(204);

    expect((await request(http).get("/me/favourites").expect(200)).body).toEqual([mine[0]]);
  });

  it("unmarks, and unmarking something never marked still succeeds", async () => {
    await request(http).put(`/me/favourites/${mine[0]}`).expect(204);
    await request(http).delete(`/me/favourites/${mine[0]}`).expect(204);
    await request(http).delete(`/me/favourites/${mine[1]}`).expect(204);

    expect((await request(http).get("/me/favourites").expect(200)).body).toEqual([]);
  });

  it("refuses a product outside the client's range, as if it did not exist", async () => {
    await request(http).put(`/me/favourites/${notMine}`).expect(404);
    await request(http).put("/me/favourites/no-such-product").expect(404);

    expect(await prisma.clientFavourite.count({ where: { clientId: sfbId } })).toBe(0);
  });

  it("never lists another client's favourites", async () => {
    const theirs = await prisma.approvedProduct.findFirstOrThrow({
      where: { clientId: cpkId },
      select: { productId: true },
    });
    await prisma.clientFavourite.create({
      data: { clientId: cpkId, productId: theirs.productId },
    });

    expect((await request(http).get("/me/favourites").expect(200)).body).toEqual([]);
  });

  it("cannot unmark another client's favourite", async () => {
    const theirs = await prisma.approvedProduct.findFirstOrThrow({
      where: { clientId: cpkId },
      select: { productId: true },
    });
    await prisma.clientFavourite.create({
      data: { clientId: cpkId, productId: theirs.productId },
    });

    await request(http).delete(`/me/favourites/${theirs.productId}`).expect(204);

    expect(await prisma.clientFavourite.count({ where: { clientId: cpkId } })).toBe(1);
  });
});

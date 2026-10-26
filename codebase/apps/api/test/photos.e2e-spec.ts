import type { INestApplication } from "@nestjs/common";
import sharp from "sharp";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PhotoPreview } from "@app/contracts";
import { prisma } from "./prisma-test-client.js";
import { ACTING, startApp } from "./test-app.js";

/** A real JPEG, deliberately not square, so the crop has something to do. */
async function photo(width = 1200, height = 600, colour = "#8a2"): Promise<Buffer> {
  return sharp({
    create: { width, height, channels: 3, background: colour },
  })
    .jpeg()
    .toBuffer();
}

describe("product photos", () => {
  let app: INestApplication<App>;
  let http: App;
  const runIds: string[] = [];
  const touched: { id: string; imageUrl: string | null }[] = [];

  beforeAll(async () => {
    // Not a test of authentication: see test-app.ts.
    ({ app, http } = await startApp());
  });

  afterAll(async () => {
    for (const product of touched) {
      await prisma.product.update({
        where: { id: product.id },
        data: { imageUrl: product.imageUrl },
      });
    }
    await prisma.importRun.deleteMany({ where: { id: { in: runIds } } });
    await app.close();
    await prisma.$disconnect();
  });

  /** Remember a product's photo so the suite can put it back. */
  async function remember(code: string) {
    const product = await prisma.product.findUniqueOrThrow({
      where: { code },
      select: { id: true, code: true, name: true, imageUrl: true },
    });
    touched.push({ id: product.id, imageUrl: product.imageUrl });
    return product;
  }

  async function upload(
    files: { name: string; data: Buffer }[],
  ): Promise<PhotoPreview> {
    const call = request(http).post("/photos/preview");
    for (const file of files) call.attach("files", file.data, file.name);

    const { body } = await call.expect(200);
    runIds.push(body.runId);
    return body;
  }

  it("matches a file name to a product code and crops it square", async () => {
    const product = await remember("BAKE0003");
    const preview = await upload([
      { name: `${product.code}.jpg`, data: await photo() },
    ]);

    expect(preview.counts).toMatchObject({ replaces: 1, unmatched: 0 });
    expect(preview.items[0]).toMatchObject({
      fileName: "BAKE0003.jpg",
      code: "BAKE0003",
      productName: product.name,
      // Every seeded product already has a category fallback image.
      outcome: "replaces",
      currentUrl: product.imageUrl,
    });

    // The cropped file is servable before anything is confirmed.
    const url = preview.items[0]!.url!;
    const response = await request(http)
      .get(url)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.setEncoding("binary");
        res.on("data", (c: string) => chunks.push(Buffer.from(c, "binary")));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);

    const meta = await sharp(response.body as Buffer).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.width).toBe(800);
    expect(meta.height).toBe(800);
  });

  it("writes nothing to the product until confirm", async () => {
    const before = await prisma.product.findUniqueOrThrow({
      where: { code: "BAKE0007" },
      select: { imageUrl: true },
    });

    await upload([{ name: "BAKE0007.jpg", data: await photo() }]);

    const after = await prisma.product.findUniqueOrThrow({
      where: { code: "BAKE0007" },
      select: { imageUrl: true },
    });
    expect(after.imageUrl).toBe(before.imageUrl);
  });

  /** The spec's "replace or keep": a product with a photo keeps it by default. */
  it("keeps an existing photo unless the file is chosen", async () => {
    const product = await remember("BAKE0021");
    const preview = await upload([
      { name: "BAKE0021.jpg", data: await photo(900, 500, "#24a") },
    ]);

    const kept = await request(http)
      .post(`/photos/${preview.runId}/confirm`)
      .send({ apply: [] })
      .expect(200);

    expect(kept.body).toMatchObject({ applied: 0, skipped: 1 });
    expect(
      (await prisma.product.findUniqueOrThrow({ where: { code: "BAKE0021" } })).imageUrl,
    ).toBe(product.imageUrl);
  });

  it("replaces it when the file is chosen", async () => {
    await remember("BAKE0025");
    const preview = await upload([
      { name: "BAKE0025.jpg", data: await photo(700, 1400, "#a24") },
    ]);

    const { body } = await request(http)
      .post(`/photos/${preview.runId}/confirm`)
      .send({ apply: ["BAKE0025.jpg"] })
      .expect(200);

    expect(body.applied).toBe(1);

    const after = await prisma.product.findUniqueOrThrow({
      where: { code: "BAKE0025" },
    });
    expect(after.imageUrl).toBe(preview.items[0]!.url);
    expect(after.imageUrl).toMatch(/^\/media\/products\//);
  });

  it("sorts out files that match nothing and files that are not images", async () => {
    const preview = await upload([
      { name: "NOSUCHCODE.jpg", data: await photo() },
      { name: "holiday snap.jpg", data: await photo() },
      { name: "BAKE0027.jpg", data: Buffer.from("this is not an image") },
    ]);

    expect(preview.counts).toMatchObject({ unmatched: 2, unreadable: 1 });

    const unmatched = preview.items.find((i) => i.fileName === "NOSUCHCODE.jpg");
    expect(unmatched?.reason).toBe("No product with the code NOSUCHCODE");

    const notACode = preview.items.find((i) => i.fileName === "holiday snap.jpg");
    expect(notACode?.reason).toBe(
      "The file name does not look like a product code",
    );

    const broken = preview.items.find((i) => i.fileName === "BAKE0027.jpg");
    expect(broken?.outcome).toBe("unreadable");
  });

  /** A browser adds " (1)" when the same file is downloaded twice. */
  it("still matches a file the browser renamed", async () => {
    const preview = await upload([
      { name: "BAKE0030 (1).jpg", data: await photo() },
    ]);

    expect(preview.items[0]?.code).toBe("BAKE0030");
  });

  it("stores the same photo once, however many times it is uploaded", async () => {
    const data = await photo(1000, 1000, "#357");
    const first = await upload([{ name: "BAKE0040.jpg", data }]);
    const second = await upload([{ name: "BAKE0046.jpg", data }]);

    // Content-addressed: identical bytes, identical key.
    expect(first.items[0]!.url).toBe(second.items[0]!.url);
  });

  it("refuses to handle the same upload twice", async () => {
    const preview = await upload([
      { name: "BAKE0065.jpg", data: await photo() },
    ]);

    await request(http).post(`/photos/${preview.runId}/confirm`).send({}).expect(200);

    const { body } = await request(http)
      .post(`/photos/${preview.runId}/confirm`)
      .send({})
      .expect(409);
    expect(body.error.message).toContain("already been handled");
  });

  it("shows the upload in the import history", async () => {
    const { body } = await request(http)
      .get("/imports/history?kind=photos")
      .expect(200);

    expect(body.length).toBeGreaterThan(0);
    expect(body[0]).toMatchObject({ kind: "photos", by: ACTING.name });
    expect(String(body[0].fileName)).toMatch(/photos?$/);
  });

  /**
   * The spec's "click one to adjust its crop".
   *
   * Built as a nine-point grid rather than a drag-and-zoom canvas, which
   * covers the case that actually happens: a tall photo with the product at
   * the top, where a centre crop cuts its head off.
   */
  describe("adjusting the crop", () => {
    /** Tall, red on top and blue underneath, so the window is visible. */
    async function twoTone(): Promise<Buffer> {
      const half = { width: 600, height: 600, channels: 3 as const };
      return sharp({ create: { ...half, height: 1200, background: "#00f" } })
        .composite([
          {
            input: await sharp({ create: { ...half, background: "#f00" } })
              .png()
              .toBuffer(),
            top: 0,
            left: 0,
          },
        ])
        .jpeg()
        .toBuffer();
    }

    /** The average red and blue of a stored square. */
    async function tone(url: string) {
      const response = await request(http)
        .get(url)
        .buffer(true)
        .parse((res, cb) => {
          const chunks: Buffer[] = [];
          res.setEncoding("binary");
          res.on("data", (c: string) => chunks.push(Buffer.from(c, "binary")));
          res.on("end", () => cb(null, Buffer.concat(chunks)));
        })
        .expect(200);

      const { channels } = await sharp(response.body as Buffer).stats();
      return { red: channels[0]!.mean, blue: channels[2]!.mean };
    }

    it("re-cuts the square from the original, not from the first crop", async () => {
      await remember("BAKE0003");
      const preview = await upload([
        { name: "BAKE0003.jpg", data: await twoTone() },
      ]);

      const centred = preview.items[0]!;
      expect(centred.position).toBe("centre");

      const { body } = await request(http)
        .post(`/photos/${preview.runId}/recrop`)
        .send({ fileName: "BAKE0003.jpg", position: "top" })
        .expect(200);

      expect(body.position).toBe("top");
      expect(body.url).not.toBe(centred.url);

      // Centre of a tall two-tone image is mostly blue; the top is all red.
      const before = await tone(centred.url!);
      const after = await tone(body.url as string);

      expect(before.blue).toBeGreaterThan(before.red);
      expect(after.red).toBeGreaterThan(after.blue);
    });

    it("confirms the adjusted crop, not the original one", async () => {
      const product = await remember("BAKE0007");
      const preview = await upload([
        { name: "BAKE0007.jpg", data: await twoTone() },
      ]);

      const { body: recropped } = await request(http)
        .post(`/photos/${preview.runId}/recrop`)
        .send({ fileName: "BAKE0007.jpg", position: "bottom" })
        .expect(200);

      await request(http)
        .post(`/photos/${preview.runId}/confirm`)
        .send({ apply: ["BAKE0007.jpg"] })
        .expect(200);

      const after = await prisma.product.findUniqueOrThrow({
        where: { id: product.id },
        select: { imageUrl: true },
      });
      expect(after.imageUrl).toBe(recropped.url);
    });

    it("will not re-crop a file that is not in the upload", async () => {
      const preview = await upload([
        { name: "BAKE0021.jpg", data: await twoTone() },
      ]);

      const { body } = await request(http)
        .post(`/photos/${preview.runId}/recrop`)
        .send({ fileName: "SOMETHING-ELSE.jpg", position: "top" })
        .expect(404);

      expect(body.error.message).toContain("not part of this upload");
    });

    it("will not re-crop an upload that has already been applied", async () => {
      await remember("BAKE0021");
      const preview = await upload([
        { name: "BAKE0021.jpg", data: await twoTone() },
      ]);
      await request(http)
        .post(`/photos/${preview.runId}/confirm`)
        .send({ apply: ["BAKE0021.jpg"] })
        .expect(200);

      const { body } = await request(http)
        .post(`/photos/${preview.runId}/recrop`)
        .send({ fileName: "BAKE0021.jpg", position: "top" })
        .expect(409);

      expect(body.error.message).toContain("already been handled");
    });
  });

  /* --- one product, one photo, cropped by hand ------------------------- */

  describe("setting one product's photo", () => {
    /**
     * A product nobody else in this file is using.
     *
     * Taken from the end of the catalogue rather than named, because Acme's own
     * codes are sparse — BAK0003 does not exist — and a hardcoded code is one
     * export away from failing for a reason that has nothing to do with
     * photos. afterAll puts each one's photo back.
     */
    let spare: { id: string; code: string; name: string; imageUrl: string | null }[] = [];

    async function freshProduct() {
      if (spare.length === 0) {
        spare = await prisma.product.findMany({
          where: { archivedAt: null },
          orderBy: { code: "desc" },
          take: 20,
          select: { id: true, code: true, name: true, imageUrl: true },
        });
      }

      const product = spare.shift()!;
      touched.push({ id: product.id, imageUrl: product.imageUrl });
      return product;
    }

    /**
     * Half red, half blue, so a crop's horizontal position is visible in the
     * result. A centre crop of this is half and half; a right-hand crop is
     * blue. That is the whole point — a test that only checked the size would
     * pass even if the coordinates were ignored.
     */
    async function twoTone(width = 1200, height = 600): Promise<Buffer> {
      const half = Math.round(width / 2);
      const left = await sharp({
        create: { width: half, height, channels: 3, background: "#d02828" },
      })
        .png()
        .toBuffer();
      const right = await sharp({
        create: { width: width - half, height, channels: 3, background: "#2850d0" },
      })
        .png()
        .toBuffer();

      return sharp({
        create: { width, height, channels: 3, background: "#000000" },
      })
        .composite([
          { input: left, left: 0, top: 0 },
          { input: right, left: half, top: 0 },
        ])
        .jpeg()
        .toBuffer();
    }

    /** The average colour of a stored photo, as [r, g, b]. */
    async function averageOf(url: string): Promise<[number, number, number]> {
      const { body } = await request(http).get(url).expect(200);
      const { data } = await sharp(body)
        .resize(1, 1, { fit: "fill" })
        .raw()
        .toBuffer({ resolveWithObject: true });

      return [data[0]!, data[1]!, data[2]!];
    }

    async function source(product: { id: string }, image?: Buffer) {
      const { body } = await request(http)
        .post(`/photos/products/${product.id}/source`)
        .attach("file", image ?? (await twoTone()), "whatever.jpg")
        .expect(200);

      return body;
    }

    it("keeps the uploaded photo as something to crop against", async () => {
      const product = await freshProduct();
      const body = await source(product);

      expect(body.width).toBe(1200);
      expect(body.height).toBe(600);
      expect(body.url).toBe(`/media/products/${body.token}`);
      // The working copy is a WebP, which is what the media route serves.
      expect(body.token).toMatch(/\.webp$/);
    });

    it("cuts the square the caller asked for, not the middle", async () => {
      const product = await freshProduct();
      const upload = await source(product);

      const { body } = await request(http)
        .post(`/photos/products/${product.id}/crop`)
        .send({ token: upload.token, crop: { x: 600, y: 0, size: 600 } })
        .expect(200);

      const [red, , blue] = await averageOf(body.url);
      expect(blue).toBeGreaterThan(red);
    });

    it("writes nothing to the product until it is applied", async () => {
      const product = await freshProduct();
      const upload = await source(product);

      await request(http)
        .post(`/photos/products/${product.id}/crop`)
        .send({ token: upload.token, crop: { x: 0, y: 0, size: 600 } })
        .expect(200);

      const after = await prisma.product.findUniqueOrThrow({
        where: { id: product.id },
        select: { imageUrl: true },
      });
      expect(after.imageUrl).toBe(product.imageUrl);
    });

    it("applies the same square the preview showed", async () => {
      const product = await freshProduct();
      const upload = await source(product);
      const crop = { x: 600, y: 0, size: 600 };

      const preview = await request(http)
        .post(`/photos/products/${product.id}/crop`)
        .send({ token: upload.token, crop })
        .expect(200);

      const applied = await request(http)
        .post(`/photos/products/${product.id}`)
        .send({ token: upload.token, crop })
        .expect(200);

      // Content-addressed, so the same cut is the same key — the picture the
      // last screen showed is the picture that gets saved, not one like it.
      expect(applied.body.imageUrl).toBe(preview.body.url);

      const after = await prisma.product.findUniqueOrThrow({
        where: { id: product.id },
        select: { imageUrl: true },
      });
      expect(after.imageUrl).toBe(applied.body.imageUrl);
    });

    it("is 800 square whatever shape went in", async () => {
      const product = await freshProduct();
      const upload = await source(product, await twoTone(400, 1500));

      const { body } = await request(http)
        .post(`/photos/products/${product.id}/crop`)
        .send({ token: upload.token, crop: { x: 0, y: 0, size: 400 } })
        .expect(200);

      const { body: bytes } = await request(http).get(body.url).expect(200);
      const meta = await sharp(bytes).metadata();
      expect([meta.width, meta.height]).toEqual([800, 800]);
    });

    it("pulls a crop that hangs over the edge back inside", async () => {
      const product = await freshProduct();
      const upload = await source(product);

      // The browser rounds; sharp throws. Clamping is the kinder answer.
      await request(http)
        .post(`/photos/products/${product.id}/crop`)
        .send({ token: upload.token, crop: { x: 1100, y: 500, size: 900 } })
        .expect(200);
    });

    it("refuses a token that is not a key it wrote", async () => {
      const product = await freshProduct();

      const { body } = await request(http)
        .post(`/photos/products/${product.id}/crop`)
        .send({
          token: "../../../etc/passwd",
          crop: { x: 0, y: 0, size: 100 },
        })
        .expect(404);

      expect(body.error.message).toContain("no longer available");
    });

    it("refuses a product that does not exist", async () => {
      await request(http)
        .post("/photos/products/nope/source")
        .attach("file", await twoTone(), "whatever.jpg")
        .expect(404);
    });

    it("refuses a file it cannot read as an image", async () => {
      const product = await freshProduct();

      const { body } = await request(http)
        .post(`/photos/products/${product.id}/source`)
        .attach("file", Buffer.from("not a picture"), "notes.txt")
        .expect(400);

      expect(body.error.message).toContain("could not be read");
    });
  });
});

import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { describe, expect, it } from "vitest";
import type { Env } from "../config/env.js";
import { BlobPhotoStorage } from "./blob-photo-storage.js";
import { FilePhotoStorage } from "./file-photo-storage.js";
import { MediaModule } from "./media.module.js";
import { PhotoStorage, keyFor } from "./photo-storage.js";

/**
 * Which adapter the configuration selects.
 *
 * Worth a test of its own because getting it wrong is silent: the API starts,
 * uploads succeed, photos are served — and then every one of them disappears
 * on the next revision, because they went to a container filesystem instead of
 * the blob container. Nothing fails loudly enough to notice in a deploy.
 */
async function storageWith(env: Partial<Env>): Promise<PhotoStorage> {
  const config = {
    get: (key: keyof Env) => env[key],
  } as unknown as ConfigService<Env, true>;

  // ConfigModule is global in the running app, which is why MediaModule does
  // not import it. A test graph has to supply that global itself.
  @Global()
  @Module({
    providers: [{ provide: ConfigService, useValue: config }],
    exports: [ConfigService],
  })
  class FakeConfigModule {}

  const module = await Test.createTestingModule({
    imports: [FakeConfigModule, MediaModule],
  }).compile();

  return module.get(PhotoStorage);
}

describe("choosing where photos are stored", () => {
  it("uses blob storage when a container is configured", async () => {
    const storage = await storageWith({
      MEDIA_BLOB_URL: "https://example.blob.core.windows.net/product-photos",
      MEDIA_ROOT: "./media",
    });

    expect(storage).toBeInstanceOf(BlobPhotoStorage);
  });

  it("falls back to the filesystem when it is not", async () => {
    const storage = await storageWith({ MEDIA_ROOT: "./media" });

    expect(storage).toBeInstanceOf(FilePhotoStorage);
  });

  it("serves both from the same path, so stored URLs survive the move", async () => {
    const key = keyFor(Buffer.from("some bytes"), "webp");

    const blob = await storageWith({
      MEDIA_BLOB_URL: "https://example.blob.core.windows.net/product-photos",
      MEDIA_ROOT: "./media",
    });
    const file = await storageWith({ MEDIA_ROOT: "./media" });

    // The reason no imageUrl in the database had to be rewritten.
    expect(blob.urlFor(key)).toBe(file.urlFor(key));
    expect(blob.urlFor(key)).toBe(`/media/products/${key}`);
  });
});

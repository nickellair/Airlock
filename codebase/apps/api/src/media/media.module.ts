import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../config/env.js";
import { BlobPhotoStorage } from "./blob-photo-storage.js";
import { FilePhotoStorage } from "./file-photo-storage.js";
import { PhotoStorage } from "./photo-storage.js";

/**
 * Picks the photo adapter from the configuration, once, at boot.
 *
 * The same shape as MailModule: a port, two adapters, and one setting that
 * decides. MEDIA_BLOB_URL present means Azure; absent means the directory at
 * MEDIA_ROOT, which is what a developer gets without configuring anything.
 */
@Module({
  providers: [
    {
      provide: PhotoStorage,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        config.get("MEDIA_BLOB_URL", { infer: true })
          ? new BlobPhotoStorage(config)
          : new FilePhotoStorage(config),
    },
  ],
  exports: [PhotoStorage],
})
export class MediaModule {}

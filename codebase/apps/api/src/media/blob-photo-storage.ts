import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DefaultAzureCredential } from "@azure/identity";
import { ContainerClient, RestError } from "@azure/storage-blob";
import type { Env } from "../config/env.js";
import { PhotoStorage } from "./photo-storage.js";

/**
 * Photos in an Azure blob container.
 *
 * Authenticated with the API's own managed identity rather than a connection
 * string: the identity already exists to pull images from the registry, and an
 * account key cannot be scoped to one container. `DefaultAzureCredential`
 * reads AZURE_CLIENT_ID from the environment, which is how it knows *which*
 * user-assigned identity to present — without it, a container app with one
 * attached identity still fails to authenticate.
 *
 * The container is private. The API goes on serving the bytes through
 * `GET media/products/*key`, so every `Product.imageUrl` already written stays
 * correct and no public, unrevocable URL is handed out. That costs one hop per
 * image, which the route's `immutable` caching makes a once-per-photo cost.
 */
@Injectable()
export class BlobPhotoStorage extends PhotoStorage {
  private readonly logger = new Logger(BlobPhotoStorage.name);
  private readonly container: ContainerClient;

  constructor(config: ConfigService<Env, true>) {
    super();

    const url = config.get("MEDIA_BLOB_URL", { infer: true })!;
    this.container = new ContainerClient(url, new DefaultAzureCredential());

    this.logger.log({ msg: "photos are stored in blob storage", url });
  }

  async put(key: string, data: Buffer): Promise<void> {
    await this.container.getBlockBlobClient(key).uploadData(data, {
      blobHTTPHeaders: {
        blobContentType: contentTypeFor(key),
        // Matches the media route's own header. The key is a content hash, so
        // the bytes under it can never change.
        blobCacheControl: "public, max-age=31536000, immutable",
      },
    });
  }

  async read(key: string): Promise<Buffer | null> {
    try {
      return await this.container.getBlockBlobClient(key).downloadToBuffer();
    } catch (error) {
      // A missing photo is a 404 to answer, not an error to raise — the same
      // contract the filesystem adapter keeps.
      if (error instanceof RestError && error.statusCode === 404) return null;
      throw error;
    }
  }
}

/**
 * The type to store a blob under.
 *
 * The media route answers `image/webp` regardless, but a blob that says what
 * it is survives being looked at in the portal, downloaded, or served directly
 * if the container is ever fronted by a CDN.
 */
function contentTypeFor(key: string): string {
  return key.endsWith(".webp") ? "image/webp" : "application/octet-stream";
}

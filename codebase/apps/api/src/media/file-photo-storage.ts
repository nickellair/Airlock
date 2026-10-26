import fs from "node:fs/promises";
import path from "node:path";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../config/env.js";
import { PhotoStorage } from "./photo-storage.js";

/**
 * Photos in a directory. The development adapter, and the fallback anywhere
 * MEDIA_BLOB_URL is not set.
 *
 * Nothing about a container's filesystem makes this safe to deploy: Container
 * Apps replaces it on every revision, and two replicas do not share one. That
 * is what BlobPhotoStorage is for.
 */
@Injectable()
export class FilePhotoStorage extends PhotoStorage {
  private readonly root: string;

  constructor(config: ConfigService<Env, true>) {
    super();
    this.root = path.resolve(config.get("MEDIA_ROOT", { infer: true }));
  }

  async put(key: string, data: Buffer): Promise<void> {
    const file = this.pathFor(key);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, data);
  }

  async read(key: string): Promise<Buffer | null> {
    try {
      return await fs.readFile(this.pathFor(key));
    } catch {
      return null;
    }
  }

  /**
   * Resolve a key to a path inside the media root, and nowhere else.
   *
   * The key reaches here from a URL, so "../../etc/passwd" is a thing someone
   * will try. Rejecting anything that escapes the root is the whole job.
   */
  private pathFor(key: string): string {
    const file = path.resolve(this.root, key);

    if (!file.startsWith(this.root + path.sep)) {
      throw new Error(`Refusing a media key that escapes the root: ${key}`);
    }

    return file;
  }
}

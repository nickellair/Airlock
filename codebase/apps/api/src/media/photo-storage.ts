import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../config/env.js";

/**
 * Where product photos live.
 *
 * A port with one adapter today. The proposal puts hosting on Azure, so this
 * will eventually be Blob Storage; writing to a directory is the local
 * version of the same thing, and keeping the seam means that change is one
 * class rather than a search for `fs` calls.
 *
 * Files are content-addressed — the key is a hash of the bytes — which makes
 * uploading the same photo twice idempotent and means a photo is never
 * overwritten in place while a page is rendering it.
 */
@Injectable()
export class PhotoStorage {
  private readonly root: string;

  constructor(config: ConfigService<Env, true>) {
    this.root = path.resolve(config.get("MEDIA_ROOT", { infer: true }));
  }

  /** The public path a stored key is served at. */
  urlFor(key: string): string {
    return `/media/products/${key}`;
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

/** The content address of some bytes: the key they are stored under. */
export function keyFor(data: Buffer, extension: string): string {
  const hash = createHash("sha256").update(data).digest("hex").slice(0, 32);
  // Two levels of fan-out so no directory ends up with ten thousand files.
  return `${hash.slice(0, 2)}/${hash.slice(2, 4)}/${hash}.${extension}`;
}

import { createHash } from "node:crypto";

/**
 * Where product photos live.
 *
 * A port with two adapters, for the same reason MailSender is one: which
 * service holds the bytes is a deployment question, not a design one. A
 * directory on a developer's disk and a blob container in Azure answer the
 * same three questions, so nothing above this interface knows which is in use.
 *
 * Files are content-addressed — the key is a hash of the bytes — which makes
 * uploading the same photo twice idempotent and means a photo is never
 * overwritten in place while a page is rendering it.
 */
export abstract class PhotoStorage {
  /**
   * The public path a stored key is served at.
   *
   * The same in both adapters, deliberately: the API serves the bytes either
   * way, so moving photos into Blob Storage does not rewrite a single
   * `Product.imageUrl` already in the database. See the decision log for what
   * that costs and when to revisit it.
   */
  urlFor(key: string): string {
    return `/media/products/${key}`;
  }

  abstract put(key: string, data: Buffer): Promise<void>;

  /** The bytes, or null when there is nothing stored under that key. */
  abstract read(key: string): Promise<Buffer | null>;
}

/** The content address of some bytes: the key they are stored under. */
export function keyFor(data: Buffer, extension: string): string {
  const hash = createHash("sha256").update(data).digest("hex").slice(0, 32);
  // Two levels of fan-out so no directory ends up with ten thousand files.
  return `${hash.slice(0, 2)}/${hash.slice(2, 4)}/${hash}.${extension}`;
}

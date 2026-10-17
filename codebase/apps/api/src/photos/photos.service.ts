import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import sharp from "sharp";
import type {
  PhotoConfirmInput,
  PhotoPosition,
  PhotoPreview,
  PhotoPreviewItem,
  PhotoRecropInput,
  PhotoResult,
} from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";
import { PhotoStorage, keyFor } from "../media/photo-storage.js";
import type { StaffContext } from "../common/staff/staff-context.js";

/** The square every product photo is cropped to. Square, per the design rules. */
const SIZE = 800;

export interface UploadedPhoto {
  originalname: string;
  buffer: Buffer;
}

/** A preview item plus the keys confirm and re-crop need. Never returned. */
interface StoredItem extends PhotoPreviewItem {
  /** The cropped square. This is what becomes the product's photo. */
  key: string | null;
  /**
   * The bytes as they were uploaded.
   *
   * Kept because a crop cannot be adjusted from its own result — moving the
   * window up means going back to the original. Content-addressed like
   * everything else, so re-uploading the same photo stores nothing new.
   */
  sourceKey: string | null;
}

/**
 * Uploading product photos in bulk.
 *
 * Two phases like every other import: the upload sorts the files and shows
 * what would happen, and a separate confirm writes the links. The difference
 * is where the files go in between — they are stored immediately, keyed by a
 * hash of their own bytes, and only the `imageUrl` column waits for the
 * confirm. That avoids holding megabytes of upload in a session, makes
 * re-uploading the same photo a no-op, and means the preview can actually
 * show the cropped result rather than guessing at it.
 *
 * Photos stored but never confirmed are orphans. They are small, they cost
 * nothing to leave, and sweeping them is a job for later rather than a reason
 * to make the upload more complicated now.
 */
@Injectable()
export class PhotosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: PhotoStorage,
  ) {}

  async preview(
    files: UploadedPhoto[],
    staff: StaffContext,
  ): Promise<PhotoPreview> {
    const codes = files.map((file) => productCodeFrom(file.originalname));
    const products = await this.prisma.product.findMany({
      where: {
        code: { in: codes.filter((code): code is string => code !== null) },
        archivedAt: null,
      },
      select: { id: true, code: true, name: true, imageUrl: true },
    });
    const byCode = new Map(products.map((product) => [product.code, product]));

    const items: StoredItem[] = [];

    for (const [index, file] of files.entries()) {
      const code = codes[index] ?? null;
      const product = code ? byCode.get(code) : undefined;

      if (!product) {
        items.push({
          fileName: file.originalname,
          outcome: "unmatched",
          code,
          productId: null,
          productName: null,
          url: null,
          currentUrl: null,
          position: "centre",
          key: null,
          sourceKey: null,
          reason: code
            ? `No product with the code ${code}`
            : "The file name does not look like a product code",
        });
        continue;
      }

      const square = await this.toSquare(file.buffer, "centre");

      if (!square) {
        items.push({
          fileName: file.originalname,
          outcome: "unreadable",
          code,
          productId: product.id,
          productName: product.name,
          url: null,
          currentUrl: product.imageUrl,
          position: "centre",
          key: null,
          sourceKey: null,
          reason: "That file could not be read as a JPG or PNG image",
        });
        continue;
      }

      const key = keyFor(square, "webp");
      const sourceKey = keyFor(file.buffer, "source");
      await this.storage.put(key, square);
      await this.storage.put(sourceKey, file.buffer);

      items.push({
        fileName: file.originalname,
        // A product keeps the photo it has unless Acme says to replace it.
        outcome: product.imageUrl ? "replaces" : "new",
        code,
        productId: product.id,
        productName: product.name,
        url: this.storage.urlFor(key),
        currentUrl: product.imageUrl,
        position: "centre",
        key,
        sourceKey,
      });
    }

    const counts = {
      new: items.filter((item) => item.outcome === "new").length,
      replaces: items.filter((item) => item.outcome === "replaces").length,
      unmatched: items.filter((item) => item.outcome === "unmatched").length,
      unreadable: items.filter((item) => item.outcome === "unreadable").length,
    };

    const run = await this.prisma.importRun.create({
      data: {
        kind: "photos",
        fileName: `${files.length} photo${files.length === 1 ? "" : "s"}`,
        status: "previewed",
        preview: { items } as never,
        added: counts.new,
        updated: counts.replaces,
        skipped: counts.unmatched + counts.unreadable,
        byStaffId: staff.staffId,
        byName: staff.name,
      },
      select: { id: true },
    });

    return { runId: run.id, counts, items: items.map(withoutKeys) };
  }

  /**
   * Take the square from somewhere else in the original photo.
   *
   * Nothing about the product changes: this rewrites one item of a preview
   * that has not been confirmed, so Acme can look at the result and adjust
   * again before committing. Re-cropping an upload that was already applied
   * is refused rather than silently ignored.
   */
  async recrop(
    runId: string,
    input: PhotoRecropInput,
  ): Promise<PhotoPreviewItem> {
    const run = await this.prisma.importRun.findUnique({ where: { id: runId } });

    if (!run || run.kind !== "photos") {
      throw new NotFoundException({
        code: "not_found",
        message: "No such photo upload.",
      });
    }

    if (run.status !== "previewed") {
      throw new ConflictException({
        code: "conflict",
        message: "This upload has already been handled.",
      });
    }

    const { items } = run.preview as unknown as { items: StoredItem[] };
    const item = items.find((candidate) => candidate.fileName === input.fileName);

    if (!item || !item.sourceKey) {
      throw new NotFoundException({
        code: "not_found",
        message: "That file is not part of this upload, or could not be read.",
      });
    }

    const source = await this.storage.read(item.sourceKey);
    const square = source ? await this.toSquare(source, input.position) : null;

    if (!square) {
      throw new ConflictException({
        code: "conflict",
        message: "That photo could not be cropped again. Upload it once more.",
      });
    }

    const key = keyFor(square, "webp");
    await this.storage.put(key, square);

    item.key = key;
    item.url = this.storage.urlFor(key);
    item.position = input.position;

    await this.prisma.importRun.update({
      where: { id: runId },
      data: { preview: { items } as never },
    });

    return withoutKeys(item);
  }

  /**
   * Link the chosen photos to their products.
   *
   * New photos are applied by default; a product that already has one is only
   * replaced when its file is named in `apply`, which is the spec's "replace
   * or keep" choice.
   */
  async confirm(
    runId: string,
    input: PhotoConfirmInput,
  ): Promise<PhotoResult> {
    const run = await this.prisma.importRun.findUnique({ where: { id: runId } });

    if (!run || run.kind !== "photos") {
      throw new NotFoundException({
        code: "not_found",
        message: "No such photo upload.",
      });
    }

    if (run.status !== "previewed") {
      throw new ConflictException({
        code: "conflict",
        message: "This upload has already been handled.",
      });
    }

    const { items } = run.preview as unknown as { items: StoredItem[] };
    const chosen = new Set(input.apply);

    const toApply = items.filter(
      (item) =>
        item.key !== null &&
        item.productId !== null &&
        (item.outcome === "new" || chosen.has(item.fileName)),
    );

    for (const item of toApply) {
      await this.prisma.product.update({
        where: { id: item.productId! },
        data: { imageUrl: this.storage.urlFor(item.key!) },
      });
    }

    await this.prisma.importRun.update({
      where: { id: runId },
      data: { status: "applied", appliedAt: new Date() },
    });

    return {
      runId,
      applied: toApply.length,
      skipped: items.length - toApply.length,
    };
  }

  /**
   * Crop to a square and re-encode.
   *
   * WebP because every browser reads it and it is a third the size of the
   * JPEGs Acme will be sending. Null when the bytes are not an image this can
   * read, which makes the file need attention rather than failing the whole
   * upload.
   */
  private async toSquare(
    data: Buffer,
    position: PhotoPosition,
  ): Promise<Buffer | null> {
    try {
      return await sharp(data)
        .rotate() // Honour the EXIF orientation before cropping, not after.
        .resize(SIZE, SIZE, { fit: "cover", position: cropPosition(position) })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      return null;
    }
  }
}

/**
 * The product code a file name carries: `PC-BRB.jpg` is PC-BRB's photo.
 *
 * A trailing " (1)" or " copy" is stripped because that is what a browser and
 * a Mac add when the same file is downloaded twice, and Acme should not have to
 * rename forty files to undo it.
 */
export function productCodeFrom(fileName: string): string | null {
  const base = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/\s*\(\d+\)$/, "")
    .replace(/\s*copy$/i, "")
    .trim()
    .toUpperCase();

  return /^[A-Z0-9][A-Z0-9-]*$/.test(base) ? base : null;
}

/**
 * Our position vocabulary in sharp's terms.
 *
 * "subject" is sharp's attention strategy, which is a number rather than a
 * name — the one value that does not pass straight through.
 */
function cropPosition(position: PhotoPosition): string | number {
  return position === "subject" ? sharp.strategy.attention : position;
}

function withoutKeys(item: StoredItem): PhotoPreviewItem {
  const { key: _key, sourceKey: _sourceKey, ...preview } = item;
  return preview;
}

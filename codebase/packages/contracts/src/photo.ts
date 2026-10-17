import { z } from "zod";

/**
 * Uploading product photos.
 *
 * Matched by file name to a product code — `PC-BRB.jpg` is the photo for
 * PC-BRB — then cropped square. The preview sorts them the way the spec
 * describes: matched, unmatched, and products that already have a photo,
 * where Acme chooses to replace or keep.
 */
export const photoOutcomeSchema = z.enum([
  /** Matched a product with no photo yet. Will be set on confirm. */
  "new",
  /** Matched a product that already has one. Replaced only if chosen. */
  "replaces",
  /** The file name matches no product code. */
  "unmatched",
  /** Not an image this can read. */
  "unreadable",
]);
export type PhotoOutcome = z.infer<typeof photoOutcomeSchema>;

/**
 * Where the square is taken from, when the centre is the wrong place.
 *
 * The spec asks for "click one to adjust its crop". This is that adjustment:
 * a nine-point grid plus "subject", which lets the imaging library find the
 * busiest region itself. It covers the case that actually happens — a tall
 * photo with the product at the top — without building a drag-and-zoom
 * canvas, and every option is one re-crop of the original bytes.
 */
export const photoPositionSchema = z
  .enum([
    "centre",
    "top",
    "right top",
    "right",
    "right bottom",
    "bottom",
    "left bottom",
    "left",
    "left top",
    /** Let the library pick: the region with the most going on in it. */
    "subject",
  ])
  .default("centre");
export type PhotoPosition = z.infer<typeof photoPositionSchema>;

export const photoRecropSchema = z.object({
  /** Which uploaded file to re-crop; names are unique within an upload. */
  fileName: z.string().min(1),
  position: photoPositionSchema,
});
export type PhotoRecropInput = z.infer<typeof photoRecropSchema>;

export interface PhotoPreviewItem {
  /** The uploaded file's name, which is what Acme recognises it by. */
  fileName: string;
  outcome: PhotoOutcome;
  /** The product code read out of the file name, if any. */
  code: string | null;
  productId: string | null;
  productName: string | null;
  /** Where the cropped version can be seen before anything is confirmed. */
  url: string | null;
  /** Where this one's square was taken from, so the picker shows it. */
  position: PhotoPosition;
  /** The photo this would replace, so the preview can show both. */
  currentUrl: string | null;
  reason?: string;
}

export interface PhotoPreview {
  runId: string;
  counts: {
    new: number;
    replaces: number;
    unmatched: number;
    unreadable: number;
  };
  items: PhotoPreviewItem[];
}

/**
 * Which photos to actually apply.
 *
 * Every file is listed by name. A product that already has a photo is only
 * replaced when Acme says so, which is the "replace or keep" choice the spec
 * asks for — so the default on confirm is to apply the new ones and keep the
 * existing ones unless named here.
 */
export const photoConfirmSchema = z.object({
  /** File names to apply. Anything not listed is left alone. */
  apply: z.array(z.string()).default([]),
});
export type PhotoConfirmInput = z.infer<typeof photoConfirmSchema>;

export interface PhotoResult {
  runId: string;
  applied: number;
  skipped: number;
}

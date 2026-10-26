import type {
  ImportKind,
  ImportPreview,
  ImportResult,
  PhotoCrop,
  PhotoPosition,
  PhotoPreview,
  PhotoPreviewItem,
  PhotoResult,
  PriceSheetMapping,
  ProductPhotoCropResult,
  ProductPhotoResult,
  ProductPhotoSource,
} from "@app/contracts";
import { api } from "@/lib/api/client";

/**
 * The two-phase import, from the screens' point of view.
 *
 * Preview writes nothing but the preview itself, so re-previewing with a
 * corrected tab mapping is free and discarding costs nothing. Confirm applies
 * exactly the rows the preview showed.
 */
export function previewImport(
  kind: ImportKind,
  file: File,
  mapping?: PriceSheetMapping,
  /** Set from a client's own page: rows for anyone else need attention. */
  onlyClientCode?: string,
): Promise<ImportPreview> {
  const form = new FormData();
  form.set("file", file);
  // Rides along as a form field because the request is already multipart.
  if (mapping) form.set("mapping", JSON.stringify(mapping));

  const query = onlyClientCode
    ? `?client=${encodeURIComponent(onlyClientCode)}`
    : "";

  return api.upload<ImportPreview>(`/imports/${kind}/preview${query}`, form);
}

export function confirmImport(runId: string): Promise<ImportResult> {
  return api.post<ImportResult>(`/imports/runs/${runId}/confirm`);
}

export function discardImport(runId: string): Promise<{ id: string }> {
  return api.post<{ id: string }>(`/imports/runs/${runId}/discard`);
}

// --- photos ----------------------------------------------------------------

export function previewPhotos(files: File[]): Promise<PhotoPreview> {
  const form = new FormData();
  for (const file of files) form.append("files", file);

  return api.upload<PhotoPreview>("/photos/preview", form);
}

/** Move the square to a different part of the original photo. */
export function recropPhoto(
  runId: string,
  fileName: string,
  position: PhotoPosition,
): Promise<PhotoPreviewItem> {
  return api.post<PhotoPreviewItem>(`/photos/${runId}/recrop`, {
    fileName,
    position,
  });
}

/**
 * New photos are applied whether or not they are listed; a product that
 * already has one is replaced only when its file name appears here. That is
 * the spec's "replace or keep", and the default is keep.
 */
export function confirmPhotos(
  runId: string,
  apply: string[],
): Promise<PhotoResult> {
  return api.post<PhotoResult>(`/photos/${runId}/confirm`, { apply });
}

// --- one product's photo ---------------------------------------------------

/** Step 1: hand the file over and get back something to crop against. */
export function uploadProductPhotoSource(
  productId: string,
  file: File,
): Promise<ProductPhotoSource> {
  const form = new FormData();
  form.append("file", file);

  return api.upload<ProductPhotoSource>(
    `/photos/products/${productId}/source`,
    form,
  );
}

/** Step 2: the square as it would be saved, saved nowhere yet. */
export function cropProductPhoto(
  productId: string,
  token: string,
  crop: PhotoCrop,
): Promise<ProductPhotoCropResult> {
  return api.post<ProductPhotoCropResult>(
    `/photos/products/${productId}/crop`,
    { token, crop },
  );
}

/** Step 3: the same square, kept. */
export function applyProductPhoto(
  productId: string,
  token: string,
  crop: PhotoCrop,
): Promise<ProductPhotoResult> {
  return api.post<ProductPhotoResult>(`/photos/products/${productId}`, {
    token,
    crop,
  });
}

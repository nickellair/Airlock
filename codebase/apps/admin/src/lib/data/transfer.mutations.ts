import type {
  ImportKind,
  ImportPreview,
  ImportResult,
  PhotoPosition,
  PhotoPreview,
  PhotoPreviewItem,
  PhotoResult,
  PriceSheetMapping,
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

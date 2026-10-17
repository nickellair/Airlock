"use server";

import { revalidatePath } from "next/cache";
import {
  importKindSchema,
  photoPositionSchema,
  type ImportKind,
  type ImportResult,
  type PhotoPreviewItem,
  type PhotoResult,
  type Permission,
  type PriceSheetMapping,
} from "@app/contracts";
import { ApiError } from "@/lib/api/client";
import { can, canManageAddresses, requireSession } from "@/lib/auth/session";
import {
  failedImport as failed,
  failedPhotos as photoFailed,
  type ImportState,
  type PhotoState,
} from "@/lib/transfer-state";
import {
  confirmImport,
  confirmPhotos,
  discardImport,
  previewImport,
  previewPhotos,
  recropPhoto,
} from "@/lib/data/transfer.mutations";

/**
 * Which switch each kind needs, mirroring the API.
 *
 * Checked here as well so the window can say no before uploading twenty
 * megabytes, and so the button is not offered to someone who cannot use it.
 * The API is still the one that enforces it.
 */
const PERMISSION: Record<Exclude<ImportKind, "addresses" | "photos">, Permission> = {
  products: "manageProducts",
  clients: "manageClients",
  approvedProducts: "managePricing",
  orders: "updateOrderStatus",
  priceSheet: "managePricing",
};

/** What a confirmed import changes, so the screen behind the window updates. */
const REVALIDATES: Record<ImportKind, string[]> = {
  products: ["/products"],
  clients: ["/clients"],
  addresses: ["/clients"],
  approvedProducts: ["/clients", "/products"],
  orders: ["/orders"],
  priceSheet: ["/clients", "/products"],
  photos: ["/products"],
};

export async function mayImport(kind: ImportKind): Promise<boolean> {
  const session = await requireSession();

  if (kind === "addresses") return canManageAddresses(session);
  if (kind === "photos") return can(session, "manageProducts");

  return can(session, PERMISSION[kind]);
}

async function authorise(kind: ImportKind): Promise<string | null> {
  if (await mayImport(kind)) return null;

  return kind === "addresses"
    ? "Only an Administrator can import delivery addresses."
    : "You do not have permission to run this import.";
}

/**
 * A failure a person can act on, or a rethrow.
 *
 * A 400 from the API is the file being wrong — a missing column, usually —
 * and its message already says which. A 500 is not the person's problem and
 * must reach the error boundary rather than be rendered as advice.
 */
function readable(error: unknown): string {
  if (error instanceof ApiError && error.status < 500) return error.message;
  throw error;
}

/**
 * One entry point for the whole window: upload, re-map, confirm.
 *
 * A single action rather than one per step because there is a single piece
 * of state — which step the window is on — and two `useActionState` hooks
 * would each hold their own copy of it, free to disagree about whether a
 * preview is still on screen.
 */
export async function importAction(
  previous: ImportState,
  formData: FormData,
): Promise<ImportState> {
  return formData.get("intent") === "confirm"
    ? confirmImportAction(previous, formData)
    : previewImportAction(previous, formData);
}

async function previewImportAction(
  previous: ImportState,
  formData: FormData,
): Promise<ImportState> {
  const kind = importKindSchema.parse(formData.get("kind"));
  const denied = await authorise(kind);
  if (denied) return failed(previous, denied);

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return failed(previous, "Choose a file to import.");
  }

  const raw = formData.get("mapping");
  const mapping =
    typeof raw === "string" && raw !== ""
      ? (JSON.parse(raw) as PriceSheetMapping)
      : undefined;

  const onlyClient = String(formData.get("onlyClient") ?? "") || undefined;

  try {
    return {
      step: "preview",
      preview: await previewImport(kind, file, mapping, onlyClient),
    };
  } catch (error) {
    return failed(previous, readable(error));
  }
}

async function confirmImportAction(
  previous: ImportState,
  formData: FormData,
): Promise<ImportState> {
  if (previous.step !== "preview") return previous;

  const kind = previous.preview.kind;
  const denied = await authorise(kind);
  if (denied) return failed(previous, denied);

  let result: ImportResult;
  try {
    result = await confirmImport(String(formData.get("runId") ?? ""));
  } catch (error) {
    return failed(previous, readable(error));
  }

  for (const path of REVALIDATES[kind]) revalidatePath(path);
  // The sidebar counts sit in the layout and change with the catalogue.
  revalidatePath("/", "layout");

  return { step: "done", kind, result };
}

/** Throwing a preview away. Nothing was written, so nothing is undone. */
export async function discardImportAction(runId: string): Promise<void> {
  await requireSession();

  try {
    await discardImport(runId);
  } catch (error) {
    // Already applied or already discarded: the window is closing either way.
    if (!(error instanceof ApiError) || error.status >= 500) throw error;
  }
}

// --- photos ----------------------------------------------------------------


/** One entry point, for the same reason as `importAction`. */
export async function photoAction(
  previous: PhotoState,
  formData: FormData,
): Promise<PhotoState> {
  return formData.get("intent") === "confirm"
    ? confirmPhotosAction(previous, formData)
    : previewPhotosAction(previous, formData);
}

async function previewPhotosAction(
  previous: PhotoState,
  formData: FormData,
): Promise<PhotoState> {
  const denied = await authorise("photos");
  if (denied) return photoFailed(previous, denied);

  const files = formData
    .getAll("files")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (files.length === 0) {
    return photoFailed(previous, "Choose some photos to upload.");
  }

  try {
    return { step: "preview", preview: await previewPhotos(files) };
  } catch (error) {
    return photoFailed(previous, readable(error));
  }
}

/**
 * Re-cut one square and hand the item back.
 *
 * Called directly rather than through a form: the grid swaps one tile's
 * picture, and re-rendering the whole window for it would lose the scroll
 * position in a grid of forty photos.
 */
export async function recropPhotoAction(
  runId: string,
  fileName: string,
  position: string,
): Promise<PhotoPreviewItem | { error: string }> {
  const denied = await authorise("photos");
  if (denied) return { error: denied };

  try {
    return await recropPhoto(
      runId,
      fileName,
      photoPositionSchema.parse(position),
    );
  } catch (error) {
    return { error: readable(error) };
  }
}

async function confirmPhotosAction(
  previous: PhotoState,
  formData: FormData,
): Promise<PhotoState> {
  if (previous.step !== "preview") return previous;

  const denied = await authorise("photos");
  if (denied) return photoFailed(previous, denied);

  let result: PhotoResult;
  try {
    result = await confirmPhotos(
      String(formData.get("runId") ?? ""),
      formData.getAll("replace").map(String),
    );
  } catch (error) {
    return photoFailed(previous, readable(error));
  }

  revalidatePath("/products");

  return { step: "done", result };
}

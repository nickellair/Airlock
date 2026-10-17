import type {
  ImportKind,
  ImportPreview,
  ImportResult,
  PhotoPreview,
  PhotoResult,
} from "@app/contracts";

/**
 * What the import and photo windows are showing.
 *
 * Here rather than beside the Server Actions for the same reason
 * `ActionState` is in lib/forms: a "use server" module may only export
 * async functions, so a starting value declared next to the action it
 * belongs to fails the build.
 *
 * One state per window rather than a set of booleans, because a window
 * shows exactly one of three things — the dropzone, the preview, or the
 * result — and three booleans can describe four impossible combinations.
 */
export type ImportState =
  | { step: "choose"; error?: string }
  | { step: "preview"; preview: ImportPreview; error?: string }
  | { step: "done"; kind: ImportKind; result: ImportResult };

export const IMPORT_IDLE: ImportState = { step: "choose" };

export type PhotoState =
  | { step: "choose"; error?: string }
  | { step: "preview"; preview: PhotoPreview; error?: string }
  | { step: "done"; result: PhotoResult };

export const PHOTO_IDLE: PhotoState = { step: "choose" };

/**
 * Keep the step, add the message.
 *
 * A failure after the import already finished has nowhere sensible to sit —
 * there is no form left to correct — so it starts the window over with the
 * message attached. In practice that branch is unreachable: the window
 * renders no upload form on the result step.
 */
export function failedImport(
  previous: ImportState,
  error: string,
): ImportState {
  return previous.step === "done"
    ? { step: "choose", error }
    : { ...previous, error };
}

export function failedPhotos(previous: PhotoState, error: string): PhotoState {
  return previous.step === "done"
    ? { step: "choose", error }
    : { ...previous, error };
}

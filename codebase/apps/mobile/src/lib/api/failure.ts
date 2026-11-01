/**
 * The API's error envelope, and what this app makes of it.
 *
 * Every endpoint answers a failure the same way, so this is API wide rather
 * than anything to do with signing in. It started beside the auth adapters
 * and moved here when the catalogue became a second caller.
 *
 * Kept free of native imports so it loads under plain Node: vitest here is
 * configured for pure modules only (see vitest.config.mts), and parsing is
 * the part that goes silently wrong if the envelope changes shape. The
 * verified shape, captured from the running API, is:
 *
 *     {"error":{"code":"unauthenticated","message":"...","requestId":"..."}}
 */

/** A failure the UI can show. `code` is stable, `message` is for a person. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Shown when a response carries nothing usable. */
export const FALLBACK_MESSAGE = "Something went wrong. Try again.";

/**
 * Reads an ApiError out of a parsed response body.
 *
 * The API deliberately answers every sign-in failure with the one code
 * `unauthenticated`, so that nothing distinguishes a wrong code on a real
 * account from any code on an address that does not exist. What it varies is
 * `message`, which it writes for a person to read, and those strings are
 * already this app's copy word for word: its SAYS.wrongCode is "That code
 * isn't right. Try again.", which is what the Code screen was designed to
 * say. So the message is passed through rather than mapped to a local string
 * that could drift from it.
 *
 * Everything is checked rather than cast. This parses data from the network,
 * where a shape that "cannot happen" is one proxy or one API version away.
 */
export function apiErrorFromBody(body: unknown): ApiError {
  const error =
    typeof body === "object" && body !== null && "error" in body
      ? (body as { error?: unknown }).error
      : undefined;

  if (typeof error !== "object" || error === null) {
    return new ApiError(FALLBACK_MESSAGE, "unknown");
  }

  const { code, message } = error as { code?: unknown; message?: unknown };

  return new ApiError(
    typeof message === "string" && message !== "" ? message : FALLBACK_MESSAGE,
    typeof code === "string" && code !== "" ? code : "unknown",
  );
}

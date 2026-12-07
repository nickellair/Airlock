import { apiUrl } from "@/lib/config";
import { readToken } from "@/lib/auth/session";
import { ApiError, FALLBACK_MESSAGE, apiErrorFromBody } from "./failure";
import { announceSessionEnded } from "./session-ended";

/**
 * Every call this app makes to the API.
 *
 * One place that knows the base URL, attaches the bearer token and turns a
 * failure into an ApiError, so no screen or query ever touches fetch. The
 * token is read from secure storage per request rather than cached: it can be
 * cleared by a sign-out at any moment, and a stale copy in a closure would
 * keep sending a credential that no longer exists.
 */
interface Options {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  /**
   * Send the stored session token. True everywhere except the two sign-in
   * endpoints, which are what a caller uses to obtain one.
   */
  authenticated?: boolean;
  /**
   * Aborts the request. Aborting is how a caller puts a time limit on a call
   * that can be slow, which the Acme Assistant's can: an aborted request fails
   * as `timeout`, not `offline`, because the network may have been fine.
   */
  signal?: AbortSignal;
}

export async function apiRequest<T>(path: string, options: Options = {}): Promise<T> {
  const { method = "GET", body, authenticated = true, signal } = options;
  const token = authenticated ? await readToken() : null;

  let response: Response;

  try {
    response = await fetch(`${apiUrl}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch {
    if (signal?.aborted) {
      throw new ApiError("No answer came back. Try again.", "timeout");
    }
    // fetch rejects only when the request never got an answer, so this is a
    // reachability problem rather than anything the person did.
    throw new ApiError("Can't reach Acme right now. Check your connection.", "offline");
  }

  if (!response.ok) {
    const failure = await failureFrom(response);
    // Refused although a token was sent: the session is over on the server
    // (expired, revoked, or the client deactivated). Without a token, a 401
    // is a wrong sign-in code and belongs to the screen that asked.
    if (response.status === 401 && token) announceSessionEnded();
    throw failure;
  }

  // Some endpoints answer 2xx with no body at all.
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/**
 * Turns an error response into an ApiError.
 *
 * Reading the envelope lives in ./failure.ts, where it is unit tested against
 * a response captured from the running API. All this adds is the part that
 * cannot be tested without a network: a body that is not JSON at all.
 */
async function failureFrom(response: Response): Promise<ApiError> {
  try {
    return apiErrorFromBody(await response.json());
  } catch {
    return new ApiError(FALLBACK_MESSAGE, "unknown");
  }
}

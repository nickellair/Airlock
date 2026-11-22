import "server-only";
import { headers } from "next/headers";
import { sessionToken } from "@/lib/auth/token";
import type { ErrorCode, ErrorIssue } from "./api-error";

/**
 * The one place this app talks to the API.
 *
 * Server-only on purpose. Every screen here is a server component and every
 * write is a Server Action, so the browser never calls the API directly and
 * `API_URL` stays a runtime value rather than a `NEXT_PUBLIC_` one inlined at
 * build — which would force one image per environment.
 *
 * Nothing is cached. The admin panel shows a live order book; a staff member
 * who acknowledges an order and sees the old status would reasonably conclude
 * the button is broken. Freshness is the feature.
 */
const BASE_URL = process.env.API_URL ?? "http://localhost:3001";

/** An API path as an absolute URL, for the calls that bypass `call`. */
export function apiUrl(path: string): URL {
  return new URL(path, BASE_URL);
}

/**
 * The bearer header, or nothing when nobody is signed in.
 *
 * Nothing rather than a placeholder, so a call made without a session gets
 * the API's own 401 instead of a confusing 401 about a malformed token.
 */
export async function authorization(): Promise<Record<string, string>> {
  const token = await sessionToken();

  return token ? { authorization: `Bearer ${token}` } : {};
}

/**
 * How many proxies stand between the browser and this server.
 *
 * Container Apps ingress is one, and it appends the true client address to
 * `x-forwarded-for` on the way in. Zero means "forward no address at all":
 * without a trusted hop there is no entry in that header the browser did not
 * write itself, and a blank is better than a lie on every history row.
 */
const TRUST_PROXY_HOPS = Math.max(
  0,
  Math.trunc(Number(process.env.TRUST_PROXY_HOPS ?? "1")) || 0,
);

/**
 * The person's own browser and address, forwarded.
 *
 * This app calls the API from its server, so without these every staff
 * request reaches the API looking like the Next container: one user agent
 * and one address for the whole company, which is what sign-in history had
 * been recording, and what every history row would have recorded too.
 *
 * The address is counted from the right of the chain. The entries at the
 * left are whatever the browser chose to send, and the one the ingress
 * appended is the only one the person being recorded did not control. It is
 * forwarded alone, so the API's first-entry read lands on it.
 */
async function forwarded(): Promise<Record<string, string>> {
  const incoming = await headers();
  const userAgent = incoming.get("user-agent");
  const chain = (incoming.get("x-forwarded-for") ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  const ip =
    TRUST_PROXY_HOPS > 0 && chain.length >= TRUST_PROXY_HOPS
      ? chain[chain.length - TRUST_PROXY_HOPS]
      : undefined;

  return {
    ...(userAgent ? { "user-agent": userAgent } : {}),
    ...(ip ? { "x-forwarded-for": ip } : {}),
  };
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly issues: ErrorIssue[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface Options {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  /** Appended as a query string; undefined and empty values are dropped. */
  query?: Record<string, string | number | undefined>;
}

async function call<T>(path: string, options: Options = {}): Promise<T> {
  const url = new URL(path, BASE_URL);

  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }

  const response = await fetch(url, {
    method: options.method ?? "GET",
    cache: "no-store",
    headers: {
      ...(await authorization()),
      ...(await forwarded()),
      ...(options.body === undefined
        ? {}
        : { "content-type": "application/json" }),
    },
    ...(options.body === undefined
      ? {}
      : { body: JSON.stringify(options.body) }),
  });

  if (response.status === 204) return undefined as T;

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) throw toApiError(response.status, payload);

  return payload as T;
}

function toApiError(status: number, payload: unknown): ApiError {
  const error = (payload as { error?: { code?: ErrorCode; message?: string; issues?: ErrorIssue[] } })
    ?.error;

  return new ApiError(
    status,
    error?.code ?? "internal",
    error?.message ?? `The API answered ${status}.`,
    error?.issues ?? [],
  );
}

/**
 * For reads where "not there" is an ordinary answer rather than a failure —
 * a product id in a URL that no longer exists, say. Only 404 is swallowed;
 * a 500 still throws, because showing an empty page for a broken API hides
 * the breakage.
 */
export async function maybe<T>(work: Promise<T>): Promise<T | null> {
  try {
    return await work;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/**
 * For a read that runs beside the session check rather than after it, so a
 * gated screen costs no extra round trip. The API refuses the read to anyone
 * the gate is about to turn away, and that refusal is the gate's answer, not
 * a failure: the screen shows its own sentence and never looks at the null.
 *
 * 401 is swallowed as well as 403. A missing session rejects every read at
 * once, and `requireSession` must be the one that decides what happens next,
 * by redirecting, rather than whichever read happened to land first. A 500
 * still throws.
 */
export async function unlessRefused<T>(work: Promise<T>): Promise<T | null> {
  try {
    return await work;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      return null;
    }
    throw error;
  }
}

/**
 * A multipart upload: spreadsheets and photos.
 *
 * Separate from `call` because the content-type must be left alone — fetch
 * writes it along with the boundary it generated, and setting it by hand
 * produces a body the server cannot split.
 */
async function upload<T>(path: string, form: FormData): Promise<T> {
  const response = await fetch(apiUrl(path), {
    method: "POST",
    cache: "no-store",
    // No content-type: fetch writes it with the boundary it generated.
    headers: await authorization(),
    body: form,
  });

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) throw toApiError(response.status, payload);

  return payload as T;
}

export const api = {
  get: <T>(path: string, query?: Options["query"]) => call<T>(path, { query }),
  post: <T>(path: string, body?: unknown) => call<T>(path, { method: "POST", body }),
  patch: <T>(path: string, body?: unknown) => call<T>(path, { method: "PATCH", body }),
  put: <T>(path: string, body?: unknown) => call<T>(path, { method: "PUT", body }),
  delete: <T>(path: string) => call<T>(path, { method: "DELETE" }),
  upload,
};

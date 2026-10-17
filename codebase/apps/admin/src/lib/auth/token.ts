import "server-only";
import { cookies } from "next/headers";
import { STAFF_IDLE_HOURS } from "@app/contracts";

/**
 * The session token, and the cookie it lives in.
 *
 * The token belongs to the API, but the cookie belongs to this app. That
 * split is the whole design: the API never sets a cookie, because it serves
 * two origins — this Next server and a React Native app — and a cookie
 * cannot reach it from either reliably. So this app keeps the token in an
 * HttpOnly cookie on its own origin and forwards it as a bearer on every
 * call.
 *
 * What that buys: the browser never sees the token, so a script on this page
 * cannot read it; and the API has no cookie-authenticated surface at all, so
 * it has no CSRF surface either. What it costs: this app has to attach the
 * header itself, which is one place — `lib/api/client.ts`.
 */
export const SESSION_COOKIE = "acme-session";

export async function sessionToken(): Promise<string | null> {
  const store = await cookies();

  return store.get(SESSION_COOKIE)?.value ?? null;
}

/**
 * Keep the token.
 *
 * `httpOnly` so no script can read it, `sameSite: lax` so it survives
 * following a link into the panel but is not sent on a cross-site POST, and
 * `secure` everywhere but development, where there is no TLS on localhost.
 *
 * The cookie's lifetime matches the session's idle window. It is not the
 * thing that decides when you are signed out — the API is, and it extends
 * the window as you work — but a cookie that outlives its session only
 * produces a token that fails on the next request.
 */
export async function keepSessionToken(token: string): Promise<void> {
  const store = await cookies();

  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: STAFF_IDLE_HOURS * 60 * 60,
  });
}

export async function forgetSessionToken(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

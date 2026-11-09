import * as SecureStore from "expo-secure-store";
import type { SessionUser } from "@app/contracts";

/**
 * Where the session token lives.
 *
 * SecureStore rather than AsyncStorage, and not a choice this app made alone:
 * the API's session.guard.ts says the same thing from the other side, that
 * "the mobile app keeps it in secure storage". The token is a bearer
 * credential with a 90-day idle life (CLIENT_IDLE_DAYS), so it belongs in the
 * iOS Keychain and Android EncryptedSharedPreferences, which is exactly what
 * this module wraps.
 *
 * Everything here is async because both platforms' backing stores are. The
 * token is never held in a module-level variable: a copy in JS memory is a
 * second place for it to leak from, and reads are cheap.
 */
const TOKEN_KEY = "acme.session.token";

export async function saveToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function readToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function clearToken(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

/** Who is signed in: the client half of the sign-in response. */
export type SessionClient = Extract<SessionUser, { kind: "client" }>["client"];

const CLIENT_KEY = "acme.session.client";

/**
 * Who the token belongs to, kept beside it.
 *
 * The client's name, code and email arrive exactly once, in the sign-in
 * response, and there is no way to ask again: `/me` serves products,
 * addresses and orders and nothing else. Without somewhere to put them the
 * screens fall back to the bundled demo fixture, and a signed-in client is
 * shown another company's name above their own catalogue.
 *
 * Not a secret, unlike the token. It lives here anyway so that signing out is
 * one call that clears everything the session left behind, rather than two
 * stores that can disagree about who is signed in.
 */
export async function saveSessionClient(client: SessionClient): Promise<void> {
  await SecureStore.setItemAsync(CLIENT_KEY, JSON.stringify(client));
}

export async function readSessionClient(): Promise<SessionClient | null> {
  const raw = await SecureStore.getItemAsync(CLIENT_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as SessionClient;
  } catch {
    // Not something this app wrote, or a half-written value. Absent is the
    // safe reading: the header falls back rather than the screen crashing.
    return null;
  }
}

export async function clearSessionClient(): Promise<void> {
  await SecureStore.deleteItemAsync(CLIENT_KEY);
}

const SEEN_REVISIONS_KEY = "acme.seen.revisions";

/**
 * Which order changes this device has already shown in full.
 *
 * Per device, and that is a consequence rather than a design: nothing records
 * on the server that a client saw a change, because the client scope is
 * read-only and placing an order is the one write a client may make. So this
 * cannot be the guarantee that they were told. It only stops the full-screen
 * notice reappearing on every launch for a change they have already read.
 *
 * The guarantee is the notice on the order itself, which is permanent and
 * derives from the order rather than from anything kept here. Clearing this
 * store, or reinstalling, shows the takeover again and loses nothing.
 *
 * Keyed by the revision event's timestamp, which is unique per order and does
 * not change. A set of strings, so it stays correct if an order is ever
 * revised more than once.
 */
export async function readSeenRevisions(): Promise<Set<string>> {
  const raw = await SecureStore.getItemAsync(SEEN_REVISIONS_KEY);
  if (!raw) return new Set();

  try {
    const parsed: unknown = JSON.parse(raw);
    return new Set(
      Array.isArray(parsed) ? parsed.filter((k) => typeof k === "string") : [],
    );
  } catch {
    return new Set();
  }
}

export async function markRevisionSeen(key: string): Promise<void> {
  const seen = await readSeenRevisions();
  seen.add(key);

  /*
   * Capped, newest kept. An unbounded list in a store meant for small secrets
   * would grow for the life of the install, and a client who has read the last
   * fifty changes does not need the fifty-first remembered.
   */
  const kept = [...seen].slice(-50);
  await SecureStore.setItemAsync(SEEN_REVISIONS_KEY, JSON.stringify(kept));
}

export async function clearSeenRevisions(): Promise<void> {
  await SecureStore.deleteItemAsync(SEEN_REVISIONS_KEY);
}

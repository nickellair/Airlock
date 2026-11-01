import * as SecureStore from "expo-secure-store";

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

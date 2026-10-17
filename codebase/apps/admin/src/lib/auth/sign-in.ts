import "server-only";
import type { SignedIn } from "@app/contracts";
import { api } from "@/lib/api/client";

/**
 * The sign-in calls, as this app makes them.
 *
 * Thin on purpose: every rule — single-use codes, the ten-minute expiry, the
 * five-attempt lockout, the neutral reply for an unknown address — is the
 * API's, and duplicating any of it here would mean two places that could
 * disagree about whether somebody is allowed in.
 */
export function requestSignInCode(email: string): Promise<{ sent: boolean }> {
  return api.post<{ sent: boolean }>("/auth/code", { email });
}

export function verifySignInCode(email: string, code: string): Promise<SignedIn> {
  return api.post<SignedIn>("/auth/code/verify", { email, code });
}

export function signInWithPassword(
  email: string,
  password: string,
): Promise<SignedIn> {
  return api.post<SignedIn>("/auth/password", { email, password });
}

export function signOutOfApi(): Promise<void> {
  return api.post<void>("/auth/sign-out");
}

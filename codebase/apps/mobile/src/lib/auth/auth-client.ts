import { signInCodeSchema, type SessionUser, type SignedIn } from "@app/contracts";
import { authMode } from "@/lib/config";
import { apiRequest } from "@/lib/api/client";
import { ApiError } from "@/lib/api/failure";
import { CLIENT } from "@/lib/data";
import {
  clearSeenRevisions,
  clearSessionClient,
  clearToken,
  readToken,
  saveSessionClient,
  saveToken,
} from "./session";

// Re-exported so the sign-in screens have one import rather than needing to
// know that the error type is shared with every other call.
export { ApiError };

/**
 * Signing in, as a port with two adapters.
 *
 * The repo's rule for anything the deployment target decides is "add an
 * adapter rather than branching at the call site", which is how MailSender
 * and PhotoStorage already work on the API side. Sign-in is the same shape of
 * problem: the demo needs the old stand-in behaviour while the real flow is
 * being built, and neither screen should contain an `if` about it.
 *
 * The adapter is chosen once, at the bottom of this file, from config.
 */
export interface AuthClient {
  /**
   * Ask for a code.
   *
   * Resolves whether or not the address belongs to anyone. The API answers an
   * unknown address exactly like a known one so that sign-in cannot be used
   * to discover who Acme's clients are, and this signature preserves that: an
   * adapter has nothing to report back that would give it away.
   */
  requestCode(email: string): Promise<void>;

  /** Exchange a code for a session. Throws ApiError if it is not accepted. */
  verifyCode(email: string, code: string): Promise<SessionUser>;

  signOut(): Promise<void>;
}

// --- the demo adapter ----------------------------------------------------

/**
 * Not a token, and never sent anywhere. It exists only so that "is there a
 * session" is one question with one answer in both modes, instead of the
 * stored-token check having a hole in it under the demo.
 */
const DEV_TOKEN = "dev-session";

/**
 * Accepts any six digits, with no network at all.
 *
 * This is what the Sign in screen did before there was an API to call, kept
 * deliberately rather than deleted: the demo runs on it. The six-digit check
 * is the real contract schema, so the dev path still refuses input the API
 * would have refused.
 */
const devAuthClient: AuthClient = {
  async requestCode() {},

  async verifyCode(email, code) {
    if (!signInCodeSchema.safeParse(code).success) {
      throw new ApiError("Enter the 6-digit code from your email", "invalid_request");
    }

    const client = {
      id: CLIENT.id,
      code: CLIENT.code,
      name: CLIENT.name,
      email,
    };

    await saveToken(DEV_TOKEN);
    await saveSessionClient(client);

    return { kind: "client", client };
  },

  async signOut() {
    await clearToken();
    await clearSessionClient();
    await clearSeenRevisions();
  },
};

// --- the real adapter ----------------------------------------------------

const apiAuthClient: AuthClient = {
  async requestCode(email) {
    // Unauthenticated by definition: this is how a caller gets a token.
    await apiRequest<void>("/auth/code", {
      method: "POST",
      body: { email },
      authenticated: false,
    });
  },

  async verifyCode(email, code) {
    const signedIn = await apiRequest<SignedIn>("/auth/code/verify", {
      method: "POST",
      body: { email, code },
      authenticated: false,
    });

    await saveToken(signedIn.token);

    // The only time the API names the client. `/me` serves products,
    // addresses and orders, so there is no second chance to ask: drop it here
    // and every screen falls back to the bundled demo client instead.
    if (signedIn.user.kind === "client") {
      await saveSessionClient(signedIn.user.client);
    }

    return signedIn.user;
  },

  async signOut() {
    const token = await readToken();

    if (token) {
      // Before clearing, because apiRequest reads the token from storage.
      try {
        await apiRequest("/auth/sign-out", { method: "POST", body: {} });
      } catch {
        // The server copy expires on its own. What matters is the next line.
      }
    }

    // Local last, and unconditional: a sign-out that failed on the wire must
    // still leave this device without a session, and without the last
    // client's name sitting in storage for the next one to see.
    await clearToken();
    await clearSessionClient();
    // Which order changes were already shown is this client's business, not
    // the next one's.
    await clearSeenRevisions();
  },
};

export const auth: AuthClient = authMode === "api" ? apiAuthClient : devAuthClient;

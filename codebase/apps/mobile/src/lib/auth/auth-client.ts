import { signInCodeSchema, type SessionUser, type SignedIn } from "@app/contracts";
import { apiUrl, authMode } from "@/lib/config";
import { CLIENT } from "@/lib/data";
import { clearToken, readToken, saveToken } from "./session";
import { AuthError, FALLBACK_MESSAGE, authErrorFromBody } from "./failure";

// Re-exported so screens have one import for signing in, rather than needing
// to know which half of this folder each piece came from.
export { AuthError };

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

  /** Exchange a code for a session. Throws AuthError if it is not accepted. */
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
      throw new AuthError("Enter the 6-digit code from your email", "invalid_request");
    }

    await saveToken(DEV_TOKEN);

    return {
      kind: "client",
      client: {
        id: CLIENT.id,
        code: CLIENT.code,
        name: CLIENT.name,
        email,
      },
    };
  },

  async signOut() {
    await clearToken();
  },
};

// --- the real adapter ----------------------------------------------------

async function post<T>(path: string, body: unknown, token?: string): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${apiUrl}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  } catch {
    // fetch rejects only when the request never got an answer, so this is a
    // reachability problem and not something the person typed.
    throw new AuthError("Can't reach Acme right now. Check your connection.", "offline");
  }

  if (!response.ok) throw await failureFrom(response);

  // Some of these endpoints answer 2xx with no body.
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/**
 * Turns an error response into an AuthError.
 *
 * The reading of the envelope lives in ./failure.ts, where it is unit tested
 * against a response captured from the running API. All this adds is the part
 * that cannot be tested without a network: a body that is not JSON at all.
 */
async function failureFrom(response: Response): Promise<AuthError> {
  try {
    return authErrorFromBody(await response.json());
  } catch {
    return new AuthError(FALLBACK_MESSAGE, "unknown");
  }
}

const apiAuthClient: AuthClient = {
  async requestCode(email) {
    await post<void>("/auth/code", { email });
  },

  async verifyCode(email, code) {
    const signedIn = await post<SignedIn>("/auth/code/verify", { email, code });
    await saveToken(signedIn.token);
    return signedIn.user;
  },

  async signOut() {
    const token = await readToken();

    // Local first. A sign-out that fails on the wire must not leave the app
    // believing it still has a session; the server copy expires on its own.
    await clearToken();
    if (!token) return;

    try {
      await post("/auth/sign-out", {}, token);
    } catch {
      // Already signed out as far as this device is concerned.
    }
  },
};

export const auth: AuthClient = authMode === "api" ? apiAuthClient : devAuthClient;

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * When a refusal means the session is over.
 *
 * The one rule here that would hurt if it went wrong: a 401 on a request that
 * carried a token ends the session, and a 401 without one does not. A wrong
 * sign-in code is a 401 `unauthenticated` too, and treating it as a lost
 * session would throw the client off the code screen mid-typing.
 *
 * The two native imports are replaced: the token store and the build config.
 */
let token: string | null = null;
vi.mock("@/lib/auth/session", () => ({ readToken: async () => token }));
vi.mock("@/lib/config", () => ({ apiUrl: "http://api.test" }));

const { apiRequest } = await import("./client");
const { onSessionEnded } = await import("./session-ended");

function answer(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  );
}

const REFUSED = { error: { code: "unauthenticated", message: "Sign in to continue." } };

describe("apiRequest and an ended session", () => {
  let ended = 0;
  let stop: () => void;

  beforeEach(() => {
    ended = 0;
    stop = onSessionEnded(() => {
      ended += 1;
    });
  });

  afterEach(() => {
    stop();
    token = null;
    vi.unstubAllGlobals();
  });

  it("announces it when a request with a token is refused", async () => {
    token = "stale";
    answer(401, REFUSED);

    await expect(apiRequest("/me/products")).rejects.toMatchObject({
      code: "unauthenticated",
    });
    expect(ended).toBe(1);
  });

  it("does not, for a wrong sign-in code", async () => {
    answer(401, { error: { code: "unauthenticated", message: "That code isn't right." } });

    await expect(
      apiRequest("/auth/code/verify", { method: "POST", body: {}, authenticated: false }),
    ).rejects.toMatchObject({ code: "unauthenticated" });
    expect(ended).toBe(0);
  });

  it("does not, for a refusal that is about permission", async () => {
    token = "live";
    answer(403, { error: { code: "forbidden", message: "No." } });

    await expect(apiRequest("/me/products")).rejects.toMatchObject({ code: "forbidden" });
    expect(ended).toBe(0);
  });
});

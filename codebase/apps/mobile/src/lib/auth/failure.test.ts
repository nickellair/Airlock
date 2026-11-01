import { describe, expect, it } from "vitest";
import { AuthError, FALLBACK_MESSAGE, authErrorFromBody } from "./failure";

/**
 * The envelope below is not invented: it is what the running API returned for
 * a replayed sign-in code, captured while wiring this up. Pinning it here is
 * the point of the file, because the screens show `message` verbatim and a
 * change to the envelope would degrade silently into "Something went wrong"
 * rather than failing anything.
 */
const VERIFIED_RESPONSE = {
  error: {
    code: "unauthenticated",
    message: "That code isn't right. Try again.",
    requestId: "1fd6c9aa-fe36-4d9a-9ae6-8f36965ef5ee",
  },
};

describe("authErrorFromBody", () => {
  it("passes the API's own words through unchanged", () => {
    const error = authErrorFromBody(VERIFIED_RESPONSE);

    expect(error.message).toBe("That code isn't right. Try again.");
    expect(error.code).toBe("unauthenticated");
  });

  it("is a real Error, so it survives instanceof in the screens", () => {
    const error = authErrorFromBody(VERIFIED_RESPONSE);

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(AuthError);
    expect(error.name).toBe("AuthError");
  });

  it("ignores requestId rather than leaking it into the message", () => {
    expect(authErrorFromBody(VERIFIED_RESPONSE).message).not.toContain("1fd6c9aa");
  });

  // Everything below is a shape the API should never send. They are here
  // because this parses network data, where "cannot happen" means "has not
  // happened yet": a proxy returning an HTML error page, or a future API
  // version renaming a field, both arrive as one of these.
  it.each([
    ["null", null],
    ["undefined", undefined],
    ["a bare string, e.g. a proxy's HTML error page", "<html>502</html>"],
    ["a number", 502],
    ["an array", []],
    ["an object with no error key", { message: "nope" }],
    ["an error that is not an object", { error: "unauthenticated" }],
    ["an error that is null", { error: null }],
  ])("falls back on %s", (_label, body) => {
    const error = authErrorFromBody(body);

    expect(error.message).toBe(FALLBACK_MESSAGE);
    expect(error.code).toBe("unknown");
  });

  it("falls back on an empty message but keeps a usable code", () => {
    const error = authErrorFromBody({ error: { code: "conflict", message: "" } });

    expect(error.message).toBe(FALLBACK_MESSAGE);
    expect(error.code).toBe("conflict");
  });

  it("keeps the message when only the code is unusable", () => {
    const error = authErrorFromBody({ error: { code: 401, message: "Slow down." } });

    expect(error.message).toBe("Slow down.");
    expect(error.code).toBe("unknown");
  });
});

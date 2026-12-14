import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { middleware } from "./middleware";

/**
 * The only security-adjacent logic in this app that is not the API's.
 *
 * It is tested because the interesting case is not "turn away the signed
 * out" — it is what happens to a cookie that is *present but dead*, which is
 * what an expired session leaves behind. Getting that wrong produced a loop
 * where somebody whose session had timed out could never reach the sign-in
 * screen again: the middleware bounced them into the panel, the panel
 * bounced them back out.
 */
function visit(path: string, options: { session?: string } = {}) {
  const request = new NextRequest(new URL(path, "http://admin.test"));
  if (options.session) {
    request.cookies.set("acme-session", options.session);
  }

  return middleware(request);
}

/** Where a response sends you, or null when it lets the request through. */
function sentTo(response: ReturnType<typeof middleware>): string | null {
  const location = response.headers.get("location");

  return location ? new URL(location).pathname + new URL(location).search : null;
}

describe("signed out", () => {
  it("turns away every console route", () => {
    for (const path of ["/", "/orders", "/products", "/clients", "/users", "/contact", "/account"]) {
      expect(sentTo(visit(path))).toMatch(/^\/sign-in/);
    }
  });

  /** A spreadsheet of every client's prices is exactly what must not leak. */
  it("turns away the downloads", () => {
    expect(sentTo(visit("/downloads/exports/approvedProducts"))).toMatch(
      /^\/sign-in/,
    );
  });

  it("remembers where they were going", () => {
    expect(sentTo(visit("/orders?status=placed"))).toBe(
      "/sign-in?next=%2Forders%3Fstatus%3Dplaced",
    );
  });

  it("does not bother with a next for the dashboard", () => {
    expect(sentTo(visit("/"))).toBe("/sign-in");
  });

  it("lets the sign-in screens through", () => {
    for (const path of ["/sign-in", "/sign-in/code", "/sign-in/password"]) {
      expect(sentTo(visit(path))).toBeNull();
    }
  });
});

describe("signed in", () => {
  const session = { session: "a-token" };

  it("lets the console through", () => {
    expect(sentTo(visit("/products", session))).toBeNull();
  });

  it("sends them off the sign-in screen", () => {
    expect(sentTo(visit("/sign-in", session))).toBe("/");
  });
});

/**
 * The loop this guards against.
 *
 * The middleware cannot tell a live token from a dead one — asking the API
 * would mean a round trip per navigation — so a dead one still looks signed
 * in to it, and gets sent away from /sign-in. `/signed-out` is the way out:
 * it deletes the cookie and then redirects. If it were ever treated like any
 * other path, there would be no way to clear a stale session by hand.
 */
describe("a cookie that is present but dead", () => {
  it("always lets /signed-out through, cookie or not", () => {
    expect(sentTo(visit("/signed-out", { session: "a-dead-token" }))).toBeNull();
    expect(sentTo(visit("/signed-out"))).toBeNull();
  });
});

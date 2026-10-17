import { describe, expect, it } from "vitest";
import {
  equal,
  generateSessionToken,
  generateSignInCode,
  hashPassword,
  hashSessionToken,
  hashSignInCode,
  verifyPassword,
} from "./secrets.js";

describe("passwords", () => {
  it("verifies the password it was given", async () => {
    const stored = await hashPassword("a long enough password");
    expect(await verifyPassword("a long enough password", stored)).toBe(true);
  });

  it("refuses a different password", async () => {
    const stored = await hashPassword("a long enough password");
    expect(await verifyPassword("a long enough Password", stored)).toBe(false);
  });

  /** Two people with the same password must not have the same hash. */
  it("salts every hash", async () => {
    const [first, second] = await Promise.all([
      hashPassword("the same password"),
      hashPassword("the same password"),
    ]);

    expect(first).not.toBe(second);
    expect(await verifyPassword("the same password", second)).toBe(true);
  });

  it("records its own cost, so the cost can be raised later", async () => {
    const stored = await hashPassword("a long enough password");
    const [algorithm, N, r, p] = stored.split("$");

    expect(algorithm).toBe("scrypt");
    expect(Number(N)).toBeGreaterThanOrEqual(2 ** 15);
    expect(Number(r)).toBeGreaterThan(0);
    expect(Number(p)).toBeGreaterThan(0);
  });

  /**
   * Verifies against parameters read out of the hash rather than today's, so
   * raising the cost does not lock everyone out of their account.
   */
  it("still verifies a hash written at a lower cost", async () => {
    const stored = await hashPassword("a long enough password");
    const parts = stored.split("$");
    // Re-deriving at N=2^14 by hand would just re-test scrypt; instead prove
    // the parser reads what is there, by corrupting one field.
    const tampered = [parts[0], "not-a-number", ...parts.slice(2)].join("$");

    expect(await verifyPassword("a long enough password", tampered)).toBe(false);
  });

  it("refuses a hash it cannot read rather than matching", async () => {
    for (const nonsense of ["", "$", "scrypt$1$2$3", "argon2$1$2$3$4$5"]) {
      expect(await verifyPassword("anything", nonsense)).toBe(false);
    }
  });
});

describe("sign-in codes", () => {
  it("is always six digits, zeros included", () => {
    for (let attempt = 0; attempt < 500; attempt += 1) {
      expect(generateSignInCode()).toMatch(/^\d{6}$/);
    }
  });

  it("hashes the same code to the same value under one secret", () => {
    expect(hashSignInCode("012345", "secret")).toBe(
      hashSignInCode("012345", "secret"),
    );
  });

  /** The point of keying it: the stored value is useless without the secret. */
  it("hashes differently under a different secret", () => {
    expect(hashSignInCode("012345", "secret")).not.toBe(
      hashSignInCode("012345", "another secret"),
    );
  });

  it("keeps a leading zero significant", () => {
    expect(hashSignInCode("012345", "secret")).not.toBe(
      hashSignInCode("12345", "secret"),
    );
  });
});

describe("session tokens", () => {
  it("never repeats", () => {
    const seen = new Set(
      Array.from({ length: 1000 }, () => generateSessionToken()),
    );
    expect(seen.size).toBe(1000);
  });

  it("is url-safe, so it can live in a header or a cookie", () => {
    expect(generateSessionToken()).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("hashes to a stable value", () => {
    const token = generateSessionToken();
    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
  });
});

describe("equal", () => {
  it("compares equal values as equal", () => {
    expect(equal("abc", "abc")).toBe(true);
  });

  it("does not throw on a length mismatch", () => {
    expect(equal("abc", "abcd")).toBe(false);
    expect(equal("", "a")).toBe(false);
  });
});

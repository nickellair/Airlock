import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import type { App } from "supertest/types.js";
import type { INestApplication } from "@nestjs/common";
import { startApp } from "./test-app.js";
import {
  PASSWORD_THROTTLE,
  REQUEST_CODE_THROTTLE,
} from "../src/auth/throttle.js";

/**
 * The limiter on the three endpoints that take no session.
 *
 * It exists because ingress went public: those three are the whole
 * unauthenticated surface, and before the flip none of it was reachable from
 * outside the container environment. See
 * infra/decision-log/2026-11-02-api-public-ingress.md.
 *
 * This suite is the only one that runs with the limiter switched on.
 * app.module.ts leaves it inert under NODE_ENV=test because `auth.e2e-spec`
 * signs in dozens of times from one address and would otherwise throttle
 * itself; the flag below opts this file back in. Without it the control
 * would ship with nothing asserting it works, which for a security control
 * on a public endpoint is the wrong trade.
 *
 * The limits come from the module rather than being typed here, so raising
 * one does not quietly leave this suite asserting the old number.
 */
describe("auth rate limiting", () => {
  let app: INestApplication<App>;
  let http: App;

  beforeAll(async () => {
    process.env.ACME_TEST_THROTTLE = "1";
    ({ app, http } = await startApp({ realGuard: true }));
  });

  afterAll(async () => {
    // Cleared rather than left set: vitest runs these files in one process
    // with fileParallelism off, so a stray flag would throttle whatever ran
    // next.
    delete process.env.ACME_TEST_THROTTLE;
    await app.close();
  });

  /**
   * An address with no account. `requestCode` answers 202 either way, by
   * design, so the budget is spent without sending mail or minting a code.
   */
  const NOBODY = "nobody@example.invalid";

  it("spends the budget, then answers 429 rather than 202", async () => {
    for (let i = 0; i < REQUEST_CODE_THROTTLE.limit; i += 1) {
      await request(http).post("/auth/code").send({ email: NOBODY }).expect(202);
    }

    const { body } = await request(http)
      .post("/auth/code")
      .send({ email: NOBODY })
      .expect(429);

    // Not "internal": a 429 that says the server broke tells the caller the
    // wrong thing about whose fault it is and whether waiting helps.
    expect(body.error.code).toBe("rate_limited");
    expect(body.error.message).not.toContain("ThrottlerException");
  });

  it("budgets the password branch separately, and tighter", async () => {
    for (let i = 0; i < PASSWORD_THROTTLE.limit; i += 1) {
      await request(http)
        .post("/auth/password")
        .send({ email: NOBODY, password: "not-the-right-password" })
        .expect(401);
    }

    await request(http)
      .post("/auth/password")
      .send({ email: NOBODY, password: "not-the-right-password" })
      .expect(429);
  });
});

import type { IncomingMessage, ServerResponse } from "node:http";
import { describe, expect, it, vi } from "vitest";
import pino from "pino";
import { REDACTED_PATHS, SAFE_REQUEST_ID, pinoHttpOptions } from "./logger.js";

/**
 * Drives the real `genReqId` with a fake request and response, and reports
 * both the id it chose and the header it set.
 */
function generateId(headers: Record<string, string | undefined> = {}) {
  const setHeader = vi.fn();
  const req = { headers } as unknown as IncomingMessage;
  const res = { setHeader } as unknown as ServerResponse;

  const id = pinoHttpOptions.genReqId?.(req, res);

  return { id: id as string, setHeader };
}

describe("redaction", () => {
  /**
   * The point of the whole exercise: the admin forwards its session as a
   * bearer token, so an unredacted logger writes a working credential into
   * Log Analytics on every authenticated request.
   */
  it("keeps the bearer token and session cookie out of the log", () => {
    const lines: string[] = [];
    const logger = pino(
      { redact: { paths: REDACTED_PATHS, censor: "[redacted]" } },
      { write: (line: string) => lines.push(line) },
    );

    logger.info({
      req: {
        headers: {
          authorization: "Bearer eyJhbGciOiJIUzI1NiJ9.SECRET",
          cookie: "acme_session=abc123",
          "user-agent": "curl/8.0",
        },
      },
      res: { headers: { "set-cookie": "acme_session=abc123; HttpOnly" } },
    });

    const written = lines.join("");

    expect(written).not.toContain("SECRET");
    expect(written).not.toContain("abc123");
    expect(written).toContain("[redacted]");
    // Headers that are not secrets must survive, or the log loses its value.
    expect(written).toContain("curl/8.0");
  });
});

describe("genReqId", () => {
  it("generates an id and echoes it as x-request-id", () => {
    const { id, setHeader } = generateId();

    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(setHeader).toHaveBeenCalledWith("x-request-id", id);
  });

  it("reuses a caller's id so one request can be followed across services", () => {
    const { id, setHeader } = generateId({ "x-request-id": "admin-7f3a2b" });

    expect(id).toBe("admin-7f3a2b");
    expect(setHeader).toHaveBeenCalledWith("x-request-id", "admin-7f3a2b");
  });

  /**
   * An id is echoed into the log, so a caller that can put newlines in it can
   * forge log lines. Anything that does not look like an id is replaced.
   */
  it("refuses an id that could forge a log line", () => {
    const { id } = generateId({
      "x-request-id": 'injected\n{"level":50,"msg":"fake"}',
    });

    expect(id).not.toContain("\n");
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("refuses an id long enough to bloat every line", () => {
    const { id } = generateId({ "x-request-id": "a".repeat(129) });

    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("accepts the shapes a real tracing header uses", () => {
    expect(SAFE_REQUEST_ID.test("3f2504e0-4f89-11d3-9a0c-0305e82c3301")).toBe(true);
    expect(SAFE_REQUEST_ID.test("req_01HQ8.test-1")).toBe(true);
    expect(SAFE_REQUEST_ID.test("")).toBe(false);
    expect(SAFE_REQUEST_ID.test("has space")).toBe(false);
  });
});

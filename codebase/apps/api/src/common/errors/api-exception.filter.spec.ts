import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { ThrottlerException } from "@nestjs/throttler";
import type { Logger } from "nestjs-pino";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { Prisma } from "../../generated/prisma/client.js";
import { ApiExceptionFilter } from "./api-exception.filter.js";
import type { ErrorResponse } from "./error-response.js";

function run(exception: unknown, requestId?: string) {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const logged = vi.fn();
  const logger = { error: logged } as unknown as Logger;
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      // pino-http puts the id here; see config/logger.ts.
      getRequest: () => (requestId ? { id: requestId } : {}),
    }),
  } as never;

  new ApiExceptionFilter(logger).catch(exception, host);

  return {
    status: status.mock.calls[0]?.[0] as number,
    body: json.mock.calls[0]?.[0] as ErrorResponse,
    logged,
  };
}

describe("ApiExceptionFilter", () => {
  it("calls a throttled request rate_limited, not internal", () => {
    // ThrottlerException is a plain HttpException carrying a 429 and no code
    // of its own, so it lands in the same branch as any other bare throw.
    // Before 429 was mapped it fell through to "internal", which told the
    // caller the server had broken rather than that it should wait.
    const { status, body } = run(new ThrottlerException());

    expect(status).toBe(429);
    expect(body.error.code).toBe("rate_limited");
  });

  it("turns a ZodError into a 400 that names the offending fields", () => {
    const schema = z.object({ lines: z.array(z.object({ quantity: z.number() })) });
    const parsed = schema.safeParse({ lines: [{ quantity: "two" }] });

    expect(parsed.success).toBe(false);
    const { status, body } = run(parsed.error);

    expect(status).toBe(400);
    expect(body.error.code).toBe("invalid_request");
    expect(body.error.issues?.[0]?.path).toBe("lines.0.quantity");
  });

  it("keeps the code a throw site supplied", () => {
    const { status, body } = run(
      new ForbiddenException({ code: "forbidden", message: "Not yours." }),
    );

    expect(status).toBe(403);
    expect(body.error).toMatchObject({ code: "forbidden", message: "Not yours." });
  });

  it("derives a code for an exception that carries none", () => {
    const { status, body } = run(new NotFoundException("No such order."));

    expect(status).toBe(404);
    expect(body.error).toMatchObject({
      code: "not_found",
      message: "No such order.",
    });
  });

  it("reports a unique violation as a conflict naming the field", () => {
    const { status, body } = run(
      new Prisma.PrismaClientKnownRequestError("duplicate", {
        code: "P2002",
        clientVersion: "7.10.0",
        meta: { target: ["email"] },
      }),
    );

    expect(status).toBe(409);
    expect(body.error.code).toBe("conflict");
    expect(body.error.message).toContain("email");
  });

  /** What the pg driver adapter actually reports. See prisma-error.ts. */
  it("names the field when the violation arrives as a constraint name", () => {
    const { status, body } = run(
      new Prisma.PrismaClientKnownRequestError("duplicate", {
        code: "P2002",
        clientVersion: "7.10.0",
        meta: {
          driverAdapterError: {
            cause: { table: "Product", constraint: { index: "Product_code_key" } },
          },
        },
      }),
    );

    expect(status).toBe(409);
    expect(body.error.message).toContain("code");
  });

  it("hides an unrecognised error behind a generic 500 and logs it", () => {
    const { status, body, logged } = run(
      new Error("connect ECONNREFUSED 10.0.0.4:5432"),
    );

    expect(status).toBe(500);
    expect(body.error).toEqual({ code: "internal", message: "Something went wrong." });
    expect(body.error.message).not.toContain("ECONNREFUSED");
    expect(logged).toHaveBeenCalled();
  });

  /**
   * A 500 deliberately says nothing useful, so the id is the only thing a
   * user can quote that finds the log line behind it.
   */
  it("returns the request id a 500 can be traced by", () => {
    const { body } = run(new Error("boom"), "req-abc123");

    expect(body.error.requestId).toBe("req-abc123");
  });

  it("logs the same id it returned", () => {
    const { logged } = run(new Error("boom"), "req-abc123");

    expect(logged).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: "req-abc123" }),
      expect.any(String),
    );
  });

  it("carries the id on a handled error too, not just a 500", () => {
    const { status, body } = run(new NotFoundException("No such order."), "req-xyz");

    expect(status).toBe(404);
    expect(body.error.requestId).toBe("req-xyz");
  });

  it("omits requestId entirely when there is no request", () => {
    const { body } = run(new NotFoundException("No such order."));

    expect(body.error).not.toHaveProperty("requestId");
  });
});

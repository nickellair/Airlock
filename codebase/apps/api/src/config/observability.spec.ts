/**
 * Proves the observability layer is *wired*, not merely configured.
 *
 * logger.spec.ts tests the options object in isolation; it would still pass if
 * LoggerModule never received it. This boots a real Nest app with the real
 * module and filter and makes a real request, so it catches the failure that
 * matters: a correct redaction list that nothing applies.
 *
 * Kept deliberately — redaction is a security control, and the day someone
 * rewires the logger this is the test that notices.
 */
import { Controller, Get, Module } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import { Logger, LoggerModule } from "nestjs-pino";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { ApiExceptionFilter } from "../common/errors/api-exception.filter.js";
import { pinoHttpOptions } from "./logger.js";

@Controller()
class ProbeController {
  @Get("boom")
  boom(): never {
    throw new Error("kaboom: postgres://user:hunter2@db:5432");
  }
}

describe("observability wiring (runtime)", () => {
  it("sets x-request-id, echoes it in the body, and redacts credentials", async () => {
    const lines: string[] = [];
    const sink = { write: (line: string) => void lines.push(line) };

    @Module({
      imports: [
        LoggerModule.forRoot({
          // transport:undefined so output reaches our sink, not a worker.
          pinoHttp: [{ ...pinoHttpOptions, transport: undefined }, sink],
        }),
      ],
      controllers: [ProbeController],
    })
    class ProbeModule {}

    const moduleRef = await Test.createTestingModule({
      imports: [ProbeModule],
    }).compile();

    const app: INestApplication = moduleRef.createNestApplication({
      bufferLogs: true,
    });
    app.useLogger(app.get(Logger));
    app.useGlobalFilters(new ApiExceptionFilter(app.get(Logger)));
    await app.init();

    const res = await request(app.getHttpServer())
      .get("/boom")
      .set("authorization", "Bearer SUPERSECRET_TOKEN")
      .set("cookie", "acme_session=TOPSECRET_SESSION");

    const logged = lines.join("");

    // --- change 2: the id exists, is echoed, and ties body to log ----------
    const header = res.headers["x-request-id"];
    expect(header).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe("internal");
    expect(res.body.error.requestId).toBe(header);
    expect(logged).toContain(header);

    // --- change 1: credentials never reach the log ------------------------
    expect(logged).not.toContain("SUPERSECRET_TOKEN");
    expect(logged).not.toContain("TOPSECRET_SESSION");
    expect(logged).toContain("[redacted]");

    // --- the 500 body still leaks nothing ---------------------------------
    expect(res.body.error.message).toBe("Something went wrong.");
    expect(JSON.stringify(res.body)).not.toContain("hunter2");
    // ...while the detail is kept where an operator can find it.
    expect(logged).toContain("kaboom");

    await app.close();
  });
});

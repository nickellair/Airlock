import { NestFactory } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";
import { Logger } from "nestjs-pino";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";
import { ApiExceptionFilter } from "./common/errors/api-exception.filter.js";
import type { Env } from "./config/env.js";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });

  app.useLogger(app.get(Logger));

  // Behind a proxy, `req.ip` is the caller's address only once Express is
  // told how many hops to trust. The limiter on the unauthenticated auth
  // routes counts per IP, so this is load-bearing rather than cosmetic: get
  // it wrong and the limit is either shared by everyone or trivially dodged.
  // See TRUST_PROXY_HOPS in config/env.ts.
  const config = app.get(ConfigService<Env, true>);
  app.set("trust proxy", config.get("TRUST_PROXY_HOPS", { infer: true }));

  // No global ValidationPipe on purpose: that needs class-validator, which
  // would be a second validation system competing with the zod schemas in
  // @app/contracts. Validate at each controller boundary with zodPipe(schema)
  // instead, so one definition serves the API and both clients.

  // One response shape for every failure, including the ZodErrors the pipe
  // throws. See common/errors/error-response.ts.
  app.useGlobalFilters(new ApiExceptionFilter(app.get(Logger)));

  // 12-factor IX: shut down cleanly on SIGTERM so deploys don't drop requests.
  app.enableShutdownHooks();

  // 0.0.0.0 is not optional: binding to localhost makes the port unreachable
  // from outside a container, and that failure looks like a network problem.
  const port = process.env.PORT ?? 3001;
  await app.listen(port, "0.0.0.0");
}

await bootstrap();

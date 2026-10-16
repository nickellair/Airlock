import { NestFactory } from "@nestjs/core";
import { Logger } from "nestjs-pino";
import { AppModule } from "./app.module.js";
import { ApiExceptionFilter } from "./common/errors/api-exception.filter.js";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.useLogger(app.get(Logger));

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

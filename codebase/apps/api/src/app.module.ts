import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { LoggerModule } from "nestjs-pino";
import { ThrottlerModule } from "@nestjs/throttler";
import { AppController } from "./app.controller.js";
import { AuthModule } from "./auth/auth.module.js";
import { AppService } from "./app.service.js";
import { CatalogueModule } from "./catalogue/catalogue.module.js";
import { ClientsModule } from "./clients/clients.module.js";
import { ContactModule } from "./contact/contact.module.js";
import { DashboardModule } from "./dashboard/dashboard.module.js";
import { HealthModule } from "./health/health.module.js";
import { MailModule } from "./mail/mail.module.js";
import { ExportsModule } from "./exports/exports.module.js";
import { ImportsModule } from "./imports/imports.module.js";
import { OrdersModule } from "./orders/orders.module.js";
import { PhotosModule } from "./photos/photos.module.js";
import { MeModule } from "./me/me.module.js";
import { NotificationsModule } from "./notifications/notifications.module.js";
import { AssistantModule } from "./assistant/assistant.module.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { SearchModule } from "./search/search.module.js";
import { StaffAccountsModule } from "./staff/staff.module.js";
import { validateEnv } from "./config/env.js";
import { REQUEST_CODE_THROTTLE } from "./auth/throttle.js";
import { pinoHttpOptions } from "./config/logger.js";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Throws at boot on bad or missing config. See src/config/env.ts.
      validate: validateEnv,
      // One .env at the workspace root is the config contract (.env.example).
      envFilePath: ["../../.env"],
      // Lets SMTP_URL be composed from the provider credential rather than
      // holding a second copy of it: see .env.example. Production sets
      // SMTP_URL directly as a secret and expands nothing.
      expandVariables: true,
    }),

    // Logging, redaction and request ids: see config/logger.ts.
    LoggerModule.forRoot({ pinoHttp: pinoHttpOptions }),

    /**
     * Rate limiting, configured here and applied nowhere by default.
     *
     * Registered so ThrottlerGuard has something to read, and deliberately
     * not bound as an APP_GUARD. The admin panel calls this API server-side,
     * so every one of its reads arrives from one address; a global per-IP
     * limit would meter the whole admin panel through that single budget.
     * The guard is attached by hand to the three routes that take no session.
     * The default below is the one those routes override. See auth/throttle.ts.
     */
    ThrottlerModule.forRoot({
      // The library's own wording is "ThrottlerException: Too Many Requests",
      // and the global filter passes a message straight through to the
      // caller, so without this the class name reaches a person's screen.
      errorMessage: "Too many attempts. Wait a few minutes and try again.",
      /**
       * Inert under test, unless a suite asks for it.
       *
       * `auth.e2e-spec.ts` signs in roughly thirty times, every request from
       * 127.0.0.1, because almost every case it covers needs a live session
       * first. Against a per-IP budget of twenty that suite throttles itself
       * from request twenty-one onward, which is what it did: nine cases went
       * from 202 to 429, the suite stopped before its cleanup, and the staff
       * row it leaves behind then failed two cardinality assertions in other
       * files. Eleven failures, one cause.
       *
       * Keyed on NODE_ENV rather than a bare flag so it can only ever be off
       * where NODE_ENV is literally "test". Production and development both
       * throttle. `throttle.e2e-spec.ts` sets ACME_TEST_THROTTLE to opt back
       * in, so the limiter still has a test proving it answers 429.
       */
      skipIf: () =>
        process.env.NODE_ENV === "test" && process.env.ACME_TEST_THROTTLE !== "1",
      throttlers: [
        {
          name: "default",
          limit: REQUEST_CODE_THROTTLE.limit,
          ttl: REQUEST_CODE_THROTTLE.ttl,
        },
      ],
    }),

    PrismaModule,
    // Both global: AuthModule provides the guard every staff controller
    // applies, and MailModule the sender that auth and staff both use.
    MailModule,
    AuthModule,
    HealthModule,
    CatalogueModule,
    ClientsModule,
    ContactModule,
    OrdersModule,
    DashboardModule,
    SearchModule,
    StaffAccountsModule,
    ImportsModule,
    ExportsModule,
    PhotosModule,
    // The customer-facing API. Last because it is the only module that reads
    // through the client-scoped Prisma client rather than PrismaService.
    MeModule,
    NotificationsModule,
    // Customer-facing too, and reads through the same scoped client.
    AssistantModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

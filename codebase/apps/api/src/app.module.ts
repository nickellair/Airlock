import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { LoggerModule } from "nestjs-pino";
import { AppController } from "./app.controller.js";
import { AuthModule } from "./auth/auth.module.js";
import { AppService } from "./app.service.js";
import { CatalogueModule } from "./catalogue/catalogue.module.js";
import { ClientsModule } from "./clients/clients.module.js";
import { DashboardModule } from "./dashboard/dashboard.module.js";
import { HealthModule } from "./health/health.module.js";
import { MailModule } from "./mail/mail.module.js";
import { ExportsModule } from "./exports/exports.module.js";
import { ImportsModule } from "./imports/imports.module.js";
import { OrdersModule } from "./orders/orders.module.js";
import { PhotosModule } from "./photos/photos.module.js";
import { MeModule } from "./me/me.module.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { SearchModule } from "./search/search.module.js";
import { StaffAccountsModule } from "./staff/staff.module.js";
import { validateEnv } from "./config/env.js";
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

    PrismaModule,
    // Both global: AuthModule provides the guard every staff controller
    // applies, and MailModule the sender that auth and staff both use.
    MailModule,
    AuthModule,
    HealthModule,
    CatalogueModule,
    ClientsModule,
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
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

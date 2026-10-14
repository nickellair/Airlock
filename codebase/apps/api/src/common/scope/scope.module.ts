import { Module, Scope as InjectionScope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { PrismaService } from "../../prisma/prisma.service.js";
import { isClientScope, type Scope } from "./client-scope.js";
import { scopedPrisma, type ScopedPrismaClient } from "./scoped-prisma.js";

/**
 * Provides the client-scoped Prisma client.
 *
 * Customer-facing modules inject CLIENT_PRISMA and never see PrismaService.
 * That module boundary is the primary defence, not the lint rule: bypassing it
 * means adding a constructor parameter of a type that is not provided to your
 * module, which is a visible diff rather than an easy mistake.
 */
export const CLIENT_PRISMA = Symbol("CLIENT_PRISMA");

interface ScopedRequest {
  scope?: Scope;
}

@Module({
  providers: [
    {
      provide: CLIENT_PRISMA,
      scope: InjectionScope.REQUEST,
      inject: [REQUEST, PrismaService],
      useFactory: (
        request: ScopedRequest,
        prisma: PrismaService,
      ): ScopedPrismaClient => {
        const scope = request.scope;

        if (!scope) {
          throw new Error(
            "No scope on the request. The auth layer must set it before a " +
              "customer-facing handler runs.",
          );
        }

        if (!isClientScope(scope)) {
          // Staff requests legitimately cross clients and must use
          // PrismaService directly. Mixing the two is a wiring bug.
          throw new Error(
            "A staff request reached CLIENT_PRISMA. Staff code should inject " +
              "PrismaService; only customer-facing modules use the scoped client.",
          );
        }

        return scopedPrisma(prisma, scope);
      },
    },
  ],
  exports: [CLIENT_PRISMA],
})
export class ScopeModule {}

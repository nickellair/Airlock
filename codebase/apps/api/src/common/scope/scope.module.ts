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
        /**
         * Resolved on first use, not here.
         *
         * Nest instantiates REQUEST-scoped providers through loadPerContext,
         * which runs BEFORE the guard pipeline. So at factory time the guard
         * has not run and `request.scope` is always absent, however correct
         * the auth layer is. Reading it on first property access instead
         * moves the check to the only moment it can succeed: inside a
         * handler, which by then a guard has admitted.
         *
         * The checks themselves are unchanged, and so is scoped-prisma.ts.
         * This only defers them.
         */
        let client: ScopedPrismaClient | undefined;

        const resolve = (): ScopedPrismaClient => {
          if (client) return client;

          const scope = request.scope;

          if (!scope) {
            throw new Error(
              "No scope on the request. A customer-facing handler ran without " +
                "ClientGuard, which is the only thing that sets it.",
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

          client = scopedPrisma(prisma, scope);
          return client;
        };

        return new Proxy({} as ScopedPrismaClient, {
          get: (_target, property) => {
            // Nest awaits whatever a factory returns, and awaiting an object
            // reads `then` on it to see whether it is a promise. Resolving on
            // that access would force the scope check back to instantiation
            // time, which is the exact thing this defers. Answering undefined
            // keeps the proxy a plain object rather than a thenable.
            //
            // Symbols go the same way: inspection, logging and equality
            // checks reach for them, and none of those is a query.
            if (property === "then" || typeof property === "symbol") {
              return undefined;
            }

            return resolve()[property as keyof ScopedPrismaClient];
          },
        });
      },
    },
  ],
  exports: [CLIENT_PRISMA],
})
export class ScopeModule {}

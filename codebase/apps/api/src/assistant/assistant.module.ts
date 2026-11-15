import { Module, Scope as InjectionScope } from "@nestjs/common";
import { CLIENT_PRISMA, ScopeModule } from "../common/scope/scope.module.js";
import type { ScopedPrismaClient } from "../common/scope/scoped-prisma.js";
import { AssistantController } from "./assistant.controller.js";
import { AssistantService } from "./assistant.service.js";
import { AssistantTurnStore } from "./assistant-turn.store.js";
import { AssistantLookups } from "./lookups/assistant-lookups.js";
import { AssistantModelModule } from "./model/model.module.js";
import { AssistantRetentionService } from "./retention.service.js";

/**
 * The Acme Assistant: a customer-facing module, like MeModule.
 *
 * Everything the assistant can read goes through AssistantLookups, which is
 * built here on CLIENT_PRISMA and given nothing else. That is the guarantee
 * that matters: whatever the model asks for, the query that runs is filtered
 * to the client who is signed in.
 *
 * AssistantTurnStore is the one thing here on the unscoped client. It only
 * writes the record of a turn, for the client id it is handed.
 */
@Module({
  imports: [ScopeModule, AssistantModelModule],
  controllers: [AssistantController],
  providers: [
    {
      provide: AssistantLookups,
      scope: InjectionScope.REQUEST,
      inject: [CLIENT_PRISMA],
      useFactory: (prisma: ScopedPrismaClient) => new AssistantLookups(prisma),
    },
    AssistantService,
    AssistantTurnStore,
    AssistantRetentionService,
  ],
})
export class AssistantModule {}

import { Injectable, Logger, Scope as InjectionScope } from "@nestjs/common";
import type { AssistantTurn, AssistantTurnRequest } from "@app/contracts";
import { AssistantTurnStore } from "./assistant-turn.store.js";
import { AssistantLookups } from "./lookups/assistant-lookups.js";
import { AssistantModel } from "./model/assistant-model.js";
import { limitedTurn } from "./turn-assembly.js";
import { runTurn } from "./turn-runner.js";

/**
 * One message in, one reply out, recorded.
 *
 * REQUEST scoped, because the lookups are: they are built per request on the
 * client-scoped Prisma client. The model is a singleton behind its port and
 * holds nothing about any one client.
 */
@Injectable({ scope: InjectionScope.REQUEST })
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);

  constructor(
    private readonly model: AssistantModel,
    private readonly lookups: AssistantLookups,
    private readonly store: AssistantTurnStore,
  ) {}

  async turn(
    clientId: string,
    sessionId: string | null,
    request: AssistantTurnRequest,
  ): Promise<AssistantTurn> {
    const id = await this.store.reserve(clientId, sessionId, request);

    if (!id) {
      this.logger.log({ msg: "assistant turn", status: "limited" });
      return limitedTurn();
    }

    const { turn, record } = await runTurn(
      { model: this.model, lookups: this.lookups },
      request,
    );

    await this.store.complete(id, turn, record);

    // What happened and how long it took, never what was said. The words are
    // in the turn's own record, which is kept for 90 days and not in a log.
    this.logger.log({
      msg: "assistant turn",
      status: turn.status,
      verdict: record.verdict,
      model: record.model,
      modelCalls: record.modelCalls,
      lookups: record.toolCalls.length,
      latencyMs: record.latencyMs,
    });

    return turn;
  }
}

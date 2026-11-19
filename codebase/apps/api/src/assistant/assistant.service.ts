import { Injectable, Logger, Scope as InjectionScope } from "@nestjs/common";
import type { AssistantTurn, AssistantTurnRequest } from "@app/contracts";
import { AssistantTurnStore } from "./assistant-turn.store.js";
import { AssistantLookups } from "./lookups/assistant-lookups.js";
import { AssistantModel } from "./model/assistant-model.js";
import { limitedTurn, unavailableTurn } from "./turn-assembly.js";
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
    sessionId: string,
    request: AssistantTurnRequest,
  ): Promise<AssistantTurn> {
    let id: string | null;

    try {
      id = await this.store.reserve(clientId, sessionId, request);
    } catch (error) {
      // Nothing was recorded, so nothing is run: an unrecorded turn would be
      // an uncounted one. The client is told the assistant is unavailable,
      // which is what it is.
      this.logger.error({ msg: "assistant turn could not be recorded", err: error });
      return unavailableTurn(request.history.length === 0);
    }

    if (!id) {
      this.logger.log({ msg: "assistant turn", status: "limited" });
      return limitedTurn();
    }

    const { turn, record } = await runTurn(
      { model: this.model, lookups: this.lookups },
      request,
    );

    try {
      await this.store.complete(id, turn, record);
    } catch (error) {
      // The reply exists and is true, so the client still gets it. The row
      // stays pending, which counts toward the day's limit as it should.
      this.logger.error({ msg: "assistant turn record could not be completed", err: error });
    }

    // An internal failure is one waiting will not cure, a wrong deployment
    // or a missing permission among them, so it is an error and raises the
    // alert. A model that is briefly unavailable is a warning: worth seeing in
    // the log with its status and request id, not worth waking anyone for.
    // Neither message holds anything a client typed.
    if (record.failure?.kind === "internal") {
      this.logger.error({ msg: "assistant turn failed", failure: record.failure.message });
    } else if (record.failure) {
      this.logger.warn({ msg: "assistant model unavailable", failure: record.failure.message });
    }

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
      ...(record.failure ? { failure: record.failure.kind } : {}),
    });

    return turn;
  }
}

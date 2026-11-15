import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from "@nestjs/common";
import {
  assistantTurnRequestSchema,
  type AssistantTurn,
  type AssistantTurnRequest,
} from "@app/contracts";
import { ClientGuard, CurrentClient, CurrentSession } from "../auth/session.guard.js";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { AssistantService } from "./assistant.service.js";

/**
 * The Acme Assistant.
 *
 * A customer endpoint like the ones under /me, and held to the same rule:
 * ClientGuard on the controller, and the client taken from the session's
 * scope. The body is a message and what the app remembers of the
 * conversation. It has no client id, and an unknown field is refused.
 *
 * Every outcome is an ordinary reply with a 200. Reaching the daily limit and
 * losing the model are things the app shows the client as part of the
 * conversation, not errors for it to handle.
 */
@Controller("me/assistant")
@UseGuards(ClientGuard)
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Post("turns")
  @HttpCode(HttpStatus.OK)
  async turn(
    @CurrentClient() clientId: string,
    @CurrentSession() sessionId: string,
    @Body(zodPipe(assistantTurnRequestSchema)) body: AssistantTurnRequest,
  ): Promise<AssistantTurn> {
    return this.assistant.turn(clientId, sessionId, body);
  }
}

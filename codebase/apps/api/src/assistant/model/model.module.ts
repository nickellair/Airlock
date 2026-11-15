import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../../config/env.js";
import { AssistantModel } from "./assistant-model.js";
import { ScriptedModel } from "./scripted-model.js";
import { UnavailableModel } from "./unavailable-model.js";

/**
 * Picks the assistant's model from the configuration, once, at boot.
 *
 * With no model configured, the choice turns on where this is running. In
 * development, tests and CI it is the scripted model, so none of them need an
 * Azure account. In production it is the unavailable model: a client must
 * never be answered by canned replies, so with nothing configured the
 * assistant says it cannot be reached.
 *
 * A configured endpoint also selects the unavailable model for now. The Azure
 * adapter is the one piece still to come, and until it lands a configured
 * endpoint must not quietly fall back to scripted replies.
 */
@Module({
  providers: [
    {
      provide: AssistantModel,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): AssistantModel => {
        const configured = config.get("AZURE_AI_ENDPOINT", { infer: true });
        const production = config.get("NODE_ENV", { infer: true }) === "production";

        return configured || production ? new UnavailableModel() : new ScriptedModel();
      },
    },
  ],
  exports: [AssistantModel],
})
export class AssistantModelModule {}

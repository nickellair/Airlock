import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../../config/env.js";
import { AssistantModel } from "./assistant-model.js";
import { AzureModel } from "./azure-model.js";
import { ScriptedModel } from "./scripted-model.js";
import { UnavailableModel } from "./unavailable-model.js";

/**
 * Picks the assistant's model from the configuration, once, at boot.
 *
 * With an endpoint and a deployment configured it is the Azure model. With
 * neither, the choice turns on where this is running. In development, tests
 * and CI it is the scripted model, so none of them need an Azure account. In
 * production it is the unavailable model: a client must never be answered by
 * canned replies, so with nothing configured the assistant says it cannot be
 * reached.
 *
 * Half a configuration, an endpoint with no deployment or the reverse, is
 * treated as none in production and as a mistake everywhere: it selects the
 * unavailable model and never the scripted one.
 */
@Module({
  providers: [
    {
      provide: AssistantModel,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): AssistantModel => {
        const endpoint = config.get("AZURE_AI_ENDPOINT", { infer: true });
        const deployment = config.get("AZURE_AI_DEPLOYMENT", { infer: true });

        if (endpoint && deployment) return new AzureModel({ endpoint, deployment });

        const production = config.get("NODE_ENV", { infer: true }) === "production";

        return endpoint || deployment || production
          ? new UnavailableModel()
          : new ScriptedModel();
      },
    },
  ],
  exports: [AssistantModel],
})
export class AssistantModelModule {}

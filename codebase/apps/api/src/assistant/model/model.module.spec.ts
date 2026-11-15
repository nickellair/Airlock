import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { describe, expect, it } from "vitest";
import type { Env } from "../../config/env.js";
import {
  AssistantModel,
  ModelUnavailableError,
  type ModelRequest,
} from "./assistant-model.js";
import { AzureModel } from "./azure-model.js";
import { AssistantModelModule } from "./model.module.js";
import { ScriptedModel } from "./scripted-model.js";
import { UnavailableModel } from "./unavailable-model.js";

async function modelWith(env: Partial<Env>): Promise<AssistantModel> {
  const config = {
    get: (key: keyof Env) => env[key],
  } as unknown as ConfigService<Env, true>;

  @Global()
  @Module({
    providers: [{ provide: ConfigService, useValue: config }],
    exports: [ConfigService],
  })
  class FakeConfigModule {}

  const module = await Test.createTestingModule({
    imports: [FakeConfigModule, AssistantModelModule],
  }).compile();

  return module.get(AssistantModel);
}

const request = (message: string): ModelRequest => ({
  input: [{ type: "message", role: "user", text: message }],
  tools: [],
  allowTools: true,
  signal: new AbortController().signal,
});

/**
 * Which model answers the assistant, chosen once at boot.
 *
 * The case that matters is the middle one. A scripted model is what a
 * developer and CI want, and it must never be what a client in production
 * talks to: canned replies about real orders would be worse than no reply.
 */
describe("choosing the assistant's model", () => {
  it("uses the scripted model when nothing is configured, so tests and CI need no Azure", async () => {
    const model = await modelWith({ NODE_ENV: "test" });
    expect(model).toBeInstanceOf(ScriptedModel);
  });

  it("answers unavailable in production when nothing is configured, and still boots", async () => {
    const model = await modelWith({ NODE_ENV: "production" });
    expect(model).toBeInstanceOf(UnavailableModel);
    await expect(model.respond(request("hello"))).rejects.toBeInstanceOf(
      ModelUnavailableError,
    );
  });
});

describe("a configured Azure deployment", () => {
  const ENDPOINT = "https://example.openai.azure.com/openai/v1/";

  it("selects the Azure model, wherever it is running", async () => {
    for (const NODE_ENV of ["development", "production"] as const) {
      const model = await modelWith({
        NODE_ENV,
        AZURE_AI_ENDPOINT: ENDPOINT,
        AZURE_AI_DEPLOYMENT: "assistant",
      });
      expect(model).toBeInstanceOf(AzureModel);
      expect(model.name).toBe("azure:assistant");
    }
  });

  // Half a configuration is a mistake, and a mistake must not be answered
  // with scripted replies about real orders.
  it.each([
    { AZURE_AI_ENDPOINT: ENDPOINT },
    { AZURE_AI_DEPLOYMENT: "assistant" },
  ])("answers unavailable when only part of it is set: %o", async (partial) => {
    const model = await modelWith({ NODE_ENV: "development", ...partial });
    expect(model).toBeInstanceOf(UnavailableModel);
  });
});

describe("the scripted model", () => {
  it("replays what a test queued, in order", async () => {
    const model = new ScriptedModel();
    model.script([
      { kind: "tool_call", call: { callId: "c1", name: "list_orders", arguments: {} }, replay: [] },
      { kind: "final", answer: { text: "Here you go." }, replay: [] },
    ]);

    expect(await model.respond(request("where is my order"))).toMatchObject({
      kind: "tool_call",
      call: { name: "list_orders" },
    });
    expect(await model.respond(request("where is my order"))).toMatchObject({
      kind: "final",
      answer: { text: "Here you go." },
    });
  });

  it("records what it was asked, so a test can see what the model was shown", async () => {
    const model = new ScriptedModel();
    model.script([{ kind: "final", answer: {}, replay: [] }]);
    await model.respond(request("hello"));

    expect(model.requests).toHaveLength(1);
    expect(model.requests[0]?.input[0]).toMatchObject({ text: "hello" });
  });

  it("lets a script decide from the request, to play a model that misbehaves", async () => {
    const model = new ScriptedModel();
    model.script((asked) => ({
      kind: "final",
      answer: { toolsWereAllowed: asked.allowTools },
      replay: [],
    }));

    expect(await model.respond({ ...request("x"), allowTools: false })).toMatchObject({
      answer: { toolsWereAllowed: false },
    });
  });
});

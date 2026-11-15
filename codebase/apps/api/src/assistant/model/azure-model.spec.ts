import { APIError } from "openai";
import type {
  Response,
  ResponseCreateParamsNonStreaming,
} from "openai/resources/responses/responses";
import { describe, expect, it } from "vitest";
import { TOOL_DEFINITIONS } from "../turn-tools.js";
import { ModelUnavailableError, type ModelRequest } from "./assistant-model.js";
import { AzureModel, type ResponsesClient } from "./azure-model.js";

/**
 * The Azure adapter, against a stand-in for the SDK.
 *
 * These pin what is sent and how each kind of answer is read. They cannot
 * show that Azure accepts the request: that needs the deployed model, and is
 * what the evaluation script is for.
 */
const response = (fields: Partial<Response>): Response =>
  ({ status: "completed", output: [], output_text: "", incomplete_details: null, ...fields }) as Response;

const adapter = (reply: Response | Error) => {
  const sent: { body: ResponseCreateParamsNonStreaming; signal: AbortSignal | undefined }[] = [];
  const client: ResponsesClient = {
    responses: {
      create: async (body, options) => {
        sent.push({ body, signal: options?.signal });
        if (reply instanceof Error) throw reply;
        return reply;
      },
    },
  };

  return {
    model: new AzureModel({ endpoint: "https://example.test/openai/v1/", deployment: "assistant", client }),
    sent,
  };
};

const signal = new AbortController().signal;
const request = (overrides: Partial<ModelRequest> = {}): ModelRequest => ({
  input: [
    { type: "message", role: "system", text: "You are the Acme Assistant." },
    { type: "message", role: "user", text: "price of chicken breast?" },
  ],
  tools: TOOL_DEFINITIONS,
  allowTools: true,
  answerSchema: { type: "object" },
  signal,
  ...overrides,
});

const apiError = (status: number, code: string, message: string) =>
  new APIError(status, { code, message }, message, new Headers());

describe("what is sent", () => {
  it("calls the deployment, keeps nothing on Azure and asks for one lookup at a time", async () => {
    const { model, sent } = adapter(response({}));
    await model.respond(request());

    expect(sent[0]?.body).toMatchObject({
      model: "assistant",
      store: false,
      parallel_tool_calls: false,
      tool_choice: "auto",
      include: ["reasoning.encrypted_content"],
    });
    expect(sent[0]?.signal).toBe(signal);
  });

  it("sends every lookup as a strict function", async () => {
    const { model, sent } = adapter(response({}));
    await model.respond(request());

    const tools = sent[0]?.body.tools ?? [];
    expect(tools).toHaveLength(TOOL_DEFINITIONS.length);
    expect(tools.every((tool) => tool.type === "function" && tool.strict === true)).toBe(true);
  });

  it("switches lookups off when only an answer is acceptable", async () => {
    const { model, sent } = adapter(response({}));
    await model.respond(request({ allowTools: false }));

    expect(sent[0]?.body.tool_choice).toBe("none");
  });

  it("asks for the answer in the given structure", async () => {
    const { model, sent } = adapter(response({}));
    await model.respond(request());

    expect(sent[0]?.body.text).toEqual({
      format: {
        type: "json_schema",
        name: "assistant_answer",
        schema: { type: "object" },
        strict: true,
      },
    });
  });

  it("sends back what the model returned earlier in the turn, unchanged and in order", async () => {
    const reasoning = { type: "reasoning", id: "rs_1", encrypted_content: "opaque" };
    const earlierCall = { type: "function_call", call_id: "call_1", name: "list_orders", arguments: "{}" };
    const { model, sent } = adapter(response({}));

    await model.respond(
      request({
        input: [
          { type: "message", role: "user", text: "where is my order?" },
          { type: "provider", item: reasoning },
          { type: "provider", item: earlierCall },
          { type: "tool_result", callId: "call_1", output: '{"orders":[]}' },
        ],
      }),
    );

    expect(sent[0]?.body.input).toEqual([
      { role: "user", content: "where is my order?" },
      reasoning,
      earlierCall,
      { type: "function_call_output", call_id: "call_1", output: '{"orders":[]}' },
    ]);
  });
});

describe("how an answer is read", () => {
  it("reads a lookup the model asked for, and keeps everything returned for replay", async () => {
    const output = [
      { type: "reasoning", id: "rs_1", encrypted_content: "opaque" },
      {
        type: "function_call",
        call_id: "call_9",
        name: "search_products",
        arguments: '{"queries":["chicken breast"]}',
      },
    ] as Response["output"];
    const { model } = adapter(response({ output }));

    expect(await model.respond(request())).toEqual({
      kind: "tool_call",
      call: {
        callId: "call_9",
        name: "search_products",
        arguments: { queries: ["chicken breast"] },
      },
      replay: output,
    });
  });

  it("hands on arguments that are not JSON, for the turn to refuse", async () => {
    const output = [
      { type: "function_call", call_id: "c", name: "get_order", arguments: "{reference:" },
    ] as Response["output"];
    const { model } = adapter(response({ output }));

    expect(await model.respond(request())).toMatchObject({
      kind: "tool_call",
      call: { arguments: "{reference:" },
    });
  });

  it("reads a final answer as the structure it was asked for", async () => {
    const { model } = adapter(
      response({ output_text: '{"intent":"answer","text":"Here you go.","show":[],"chips":[]}' }),
    );

    expect(await model.respond(request())).toMatchObject({
      kind: "final",
      answer: { intent: "answer", text: "Here you go." },
    });
  });

  it("hands on a final answer that is not JSON, for the turn to replace", async () => {
    const { model } = adapter(response({ output_text: "Chicken is AED 172." }));

    expect(await model.respond(request())).toMatchObject({
      kind: "final",
      answer: "Chicken is AED 172.",
    });
  });
});

describe("when Azure will not or cannot answer", () => {
  it("treats a filtered prompt as a refusal", async () => {
    const { model } = adapter(apiError(400, "content_filter", "The prompt was filtered."));
    expect(await model.respond(request())).toEqual({ kind: "refused" });
  });

  it("treats a filtered reply as a refusal", async () => {
    const { model } = adapter(
      response({ status: "incomplete", incomplete_details: { reason: "content_filter" } }),
    );
    expect(await model.respond(request())).toEqual({ kind: "refused" });
  });

  it("treats the model declining as a refusal", async () => {
    const output = [
      {
        type: "message",
        id: "m",
        role: "assistant",
        status: "completed",
        content: [{ type: "refusal", refusal: "I can't help with that." }],
      },
    ] as Response["output"];
    const { model } = adapter(response({ output }));

    expect(await model.respond(request())).toEqual({ kind: "refused" });
  });

  it("reports a rate limit that outlasted the retries as unavailable", async () => {
    const { model } = adapter(apiError(429, "rate_limit_exceeded", "Slow down."));
    await expect(model.respond(request())).rejects.toBeInstanceOf(ModelUnavailableError);
  });

  it("says which status came back, and nothing of what the client typed", async () => {
    const { model } = adapter(
      apiError(500, "server_error", 'Failed on input "price of chicken breast?"'),
    );

    const error = await model.respond(request()).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ModelUnavailableError);
    expect((error as Error).message).toBe("Azure answered 500 (server_error)");
  });

  it("reports a failure to connect as unavailable", async () => {
    const { model } = adapter(new TypeError("fetch failed"));
    await expect(model.respond(request())).rejects.toThrow("Azure could not be reached (TypeError)");
  });
});

import {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  APIUserAbortError,
  OpenAIError,
} from "openai";
import type {
  Response,
  ResponseCreateParamsNonStreaming,
} from "openai/resources/responses/responses";
import { describe, expect, it } from "vitest";
import { TOOL_DEFINITIONS } from "../turn-tools.js";
import {
  ModelFaultError,
  ModelUnavailableError,
  type ModelRequest,
} from "./assistant-model.js";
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
      reasoning: { effort: "low" },
      model: "assistant",
      store: false,
      parallel_tool_calls: false,
      tool_choice: "auto",
      include: ["reasoning.encrypted_content"],
    });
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

  it("says which status and request came back, and nothing of what the client typed", async () => {
    const { model } = adapter(
      APIError.generate(
        500,
        { error: { code: "server_error", message: 'Failed on input "price of chicken breast?"' } },
        'Failed on input "price of chicken breast?"',
        new Headers({ "x-request-id": "req_123" }),
      ),
    );

    const error = await model.respond(request()).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ModelUnavailableError);
    expect((error as Error).message).toBe(
      "Azure answered 500 (InternalServerError, server_error, request req_123)",
    );
  });

  it.each([
    [401, "AuthenticationError"],
    [403, "PermissionDeniedError"],
    [404, "NotFoundError"],
    [400, "BadRequestError"],
  ])("reports a %i as a fault to fix, not as a model that is briefly away", async (status, kind) => {
    const { model } = adapter(
      APIError.generate(status, { error: { code: "nope", message: "no" } }, "no", new Headers()),
    );

    const error = await model.respond(request()).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ModelFaultError);
    expect(error).not.toBeInstanceOf(ModelUnavailableError);
    expect((error as Error).message).toContain(`Azure answered ${status} (${kind}, nope`);
  });

  it("tells a timeout, a lost connection and an abort apart", async () => {
    const message = async (thrown: Error) =>
      ((await adapter(thrown).model.respond(request()).catch((caught: unknown) => caught)) as Error);

    const timeout = await message(new APIConnectionTimeoutError());
    const connection = await message(new APIConnectionError({ message: "socket hang up" }));
    const aborted = await message(new APIUserAbortError());

    for (const error of [timeout, connection, aborted]) {
      expect(error).toBeInstanceOf(ModelUnavailableError);
    }
    expect(timeout.message).toBe("Azure could not be reached (APIConnectionTimeoutError)");
    expect(connection.message).toBe("Azure could not be reached (APIConnectionError)");
    expect(aborted.message).toBe("Azure did not answer in time (APIUserAbortError)");
  });

  it("reports a token that could not be had as a fault, naming what failed", async () => {
    class CredentialUnavailableError extends Error {}
    const { model } = adapter(
      new OpenAIError("token", { cause: new CredentialUnavailableError("no identity") }),
    );

    const error = await model.respond(request()).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ModelFaultError);
    expect((error as Error).message).toBe(
      "The call to Azure could not be made (OpenAIError, caused by CredentialUnavailableError)",
    );
  });

  it("does not read a failed or cut-off response as an answer", async () => {
    const failed = adapter(
      response({ status: "failed", error: { code: "server_error", message: "x" } as Response["error"] }),
    );
    const cutOff = adapter(
      response({
        status: "incomplete",
        incomplete_details: { reason: "max_output_tokens" },
      }),
    );

    await expect(failed.model.respond(request())).rejects.toThrow(
      "Azure returned a response that is failed (server_error)",
    );
    await expect(cutOff.model.respond(request())).rejects.toThrow(
      "Azure returned a response that is incomplete (max_output_tokens)",
    );
    await expect(cutOff.model.respond(request())).rejects.toBeInstanceOf(ModelUnavailableError);
  });

  it("gives each step its own time limit on top of the turn's", async () => {
    const turn = new AbortController();
    const { model, sent } = adapter(response({}));
    await model.respond(request({ signal: turn.signal }));

    const sentSignal = sent[0]?.signal;
    expect(sentSignal).not.toBe(turn.signal);
    expect(sentSignal?.aborted).toBe(false);

    turn.abort();
    expect(sentSignal?.aborted).toBe(true);
  });
});

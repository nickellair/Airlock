import { DefaultAzureCredential, getBearerTokenProvider } from "@azure/identity";
import OpenAI, { APIError } from "openai";
import type {
  Response,
  ResponseCreateParamsNonStreaming,
  ResponseInputItem,
} from "openai/resources/responses/responses";
import {
  AssistantModel,
  ModelUnavailableError,
  type ModelInputItem,
  type ModelRequest,
  type ModelStep,
} from "./assistant-model.js";

/** What Microsoft Entra issues tokens for when the caller is an Azure AI model. */
const TOKEN_SCOPE = "https://ai.azure.com/.default";

/**
 * Per call. The turn has its own deadline across all of its calls, passed in
 * as a signal; this stops a single call from using up the whole of it.
 */
const CALL_TIMEOUT_MS = 15_000;

/** The one part of the SDK this adapter uses, so a test can stand in for it. */
export interface ResponsesClient {
  responses: {
    create(
      body: ResponseCreateParamsNonStreaming,
      options?: { signal?: AbortSignal },
    ): Promise<Response>;
  };
}

/**
 * The Acme Assistant's model, served from an Azure AI deployment.
 *
 * Keyless. The API presents its managed identity, exactly as it does for
 * blob storage, and there is no key to hold, rotate or leak. DefaultAzure
 * Credential reads AZURE_CLIENT_ID, which the container app already sets, and
 * falls back to `az login` on a developer's machine.
 *
 * Stateless on Azure's side as well: `store: false`, so nothing of a
 * conversation is kept by the provider between calls. The price of that is
 * that everything the model returned earlier in a turn has to be sent back
 * on the next call, in order and unchanged, reasoning included. Those items
 * are what the turn loop carries as `replay` and never reads.
 *
 * One lookup per call. Azure does not allow strict function schemas together
 * with parallel calls, and strict is the one worth having: it is what
 * guarantees a call's arguments parse.
 */
export class AzureModel extends AssistantModel {
  readonly name: string;

  private readonly client: ResponsesClient;
  private readonly deployment: string;

  constructor(options: { endpoint: string; deployment: string; client?: ResponsesClient }) {
    super();
    this.deployment = options.deployment;
    this.name = `azure:${options.deployment}`;
    this.client =
      options.client ??
      new OpenAI({
        baseURL: options.endpoint,
        apiKey: getBearerTokenProvider(new DefaultAzureCredential(), TOKEN_SCOPE),
        // The SDK retries a rate limit or a server error twice, honouring
        // the wait Azure asks for. That is the only retry anywhere: the turn
        // loop does not retry on top of it.
        maxRetries: 2,
        timeout: CALL_TIMEOUT_MS,
      });
  }

  async respond(request: ModelRequest): Promise<ModelStep> {
    let response: Response;

    try {
      response = await this.client.responses.create(
        {
          // On Azure this is the name of the deployment, not of the model.
          model: this.deployment,
          input: request.input.map(toInputItem),
          tools: request.tools.map((tool) => ({
            type: "function" as const,
            name: tool.name,
            description: tool.description,
            parameters: tool.parameters,
            strict: true,
          })),
          tool_choice: request.allowTools ? "auto" : "none",
          parallel_tool_calls: false,
          store: false,
          include: ["reasoning.encrypted_content"],
          ...(request.answerSchema
            ? {
                text: {
                  format: {
                    type: "json_schema" as const,
                    name: "assistant_answer",
                    schema: request.answerSchema,
                    strict: true,
                  },
                },
              }
            : {}),
        },
        { signal: request.signal },
      );
    } catch (error) {
      if (isContentFilter(error)) return { kind: "refused" };

      // Status and code only. An API error's message can quote the request,
      // and the request holds what a client typed.
      throw new ModelUnavailableError(
        error instanceof APIError
          ? `Azure answered ${error.status ?? "no status"} (${String(error.code ?? error.name)})`
          : `Azure could not be reached (${error instanceof Error ? error.name : "unknown error"})`,
      );
    }

    if (
      response.status === "incomplete" &&
      response.incomplete_details?.reason === "content_filter"
    ) {
      return { kind: "refused" };
    }

    const replay: unknown[] = response.output;
    const call = response.output.find((item) => item.type === "function_call");

    if (call) {
      return {
        kind: "tool_call",
        call: { callId: call.call_id, name: call.name, arguments: parseJson(call.arguments) },
        replay,
      };
    }

    const refused = response.output.some(
      (item) =>
        item.type === "message" && item.content.some((part) => part.type === "refusal"),
    );
    if (refused) return { kind: "refused" };

    return { kind: "final", answer: parseJson(response.output_text), replay };
  }
}

function toInputItem(item: ModelInputItem): ResponseInputItem {
  switch (item.type) {
    case "message":
      return { role: item.role, content: item.text };
    case "tool_result":
      return { type: "function_call_output", call_id: item.callId, output: item.output };
    case "provider":
      // Something this adapter returned earlier in the turn, sent back as is.
      return item.item as ResponseInputItem;
  }
}

/**
 * The text as JSON, or the text itself when it is not JSON.
 *
 * Never throws. Arguments or an answer that fail to parse are handed on as
 * they are, and the turn loop's own validation turns them into an error the
 * model can read or a sentence that is replaced.
 */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Azure refuses a filtered prompt with a 400 whose code says so. */
function isContentFilter(error: unknown): boolean {
  return error instanceof APIError && error.status === 400 && error.code === "content_filter";
}

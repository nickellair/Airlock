import { DefaultAzureCredential, getBearerTokenProvider } from "@azure/identity";
import OpenAI, { APIConnectionError, APIError, APIUserAbortError } from "openai";
import type {
  Response,
  ResponseCreateParamsNonStreaming,
  ResponseInputItem,
} from "openai/resources/responses/responses";
import {
  AssistantModel,
  ModelFaultError,
  ModelUnavailableError,
  type ModelInputItem,
  type ModelRequest,
  type ModelStep,
} from "./assistant-model.js";

/** What Microsoft Entra issues tokens for when the caller is an Azure AI model. */
const TOKEN_SCOPE = "https://ai.azure.com/.default";

/**
 * For one step of a turn, retries included. The turn has its own deadline
 * across all of its steps, passed in as a signal; this stops a single step
 * from using up the whole of it.
 *
 * It is enforced with a signal of the adapter's own, not the SDK's `timeout`
 * alone. The SDK's applies to each attempt and it retries an attempt that
 * timed out, so on its own it would let one hung call run three times over.
 */
const CALL_TIMEOUT_MS = 15_000;

/**
 * How hard the model thinks before each step.
 *
 * The first evaluation ran at the default and a turn that fills the cart,
 * three steps, took 9 to 20 seconds against a 20 second limit: one such turn
 * in three ran out of time. Each step here is a small decision, which lookup
 * or which cards, and does not need long thought. "low" and not "minimal",
 * because choosing the right lookup is the one thing that must not get worse.
 * Change it only with an evaluation run either side.
 */
const REASONING_EFFORT = "low";

/** A single attempt. Short enough that a retry still fits in the step. */
const ATTEMPT_TIMEOUT_MS = 8_000;

/**
 * Statuses that waiting can cure: a timeout, a conflict, a rate limit, or a
 * fault on Azure's side. Every other 4xx is a fault on ours.
 */
const isTransient = (status: number) =>
  status === 408 || status === 409 || status === 429 || status >= 500;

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
        timeout: ATTEMPT_TIMEOUT_MS,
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
          reasoning: { effort: REASONING_EFFORT },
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
        { signal: AbortSignal.any([request.signal, AbortSignal.timeout(CALL_TIMEOUT_MS)]) },
      );
    } catch (error) {
      if (isContentFilter(error)) return { kind: "refused" };

      throw failureOf(error);
    }

    if (
      response.status === "incomplete" &&
      response.incomplete_details?.reason === "content_filter"
    ) {
      return { kind: "refused" };
    }

    // Anything else that is not a finished response is not an answer. Read as
    // one, a failed or cut-off response would come out as an empty sentence,
    // cost a repair call and count against the client's day.
    if (response.status && response.status !== "completed") {
      const why = response.error?.code ?? response.incomplete_details?.reason ?? "no reason given";
      throw new ModelUnavailableError(`Azure returned a response that is ${response.status} (${why})`);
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

/**
 * What went wrong, as the kind of error the turn should record.
 *
 * The label carries the SDK's class name, the status, Azure's error code and
 * its request id, and never the message: an API error's message can quote the
 * request, and the request holds what a client typed. The class name is read
 * from the constructor because every SDK error reports its `name` as "Error".
 */
function failureOf(error: unknown): Error {
  const kind = error instanceof Error ? error.constructor.name : "unknown error";

  // The turn's deadline or this step's own, or the network. All pass.
  if (error instanceof APIUserAbortError) {
    return new ModelUnavailableError(`Azure did not answer in time (${kind})`);
  }
  if (error instanceof APIConnectionError) {
    return new ModelUnavailableError(`Azure could not be reached (${kind})`);
  }

  if (error instanceof APIError && typeof error.status === "number") {
    const label =
      `Azure answered ${error.status} (${kind}, ${String(error.code ?? "no code")}, ` +
      `request ${error.requestID ?? "unknown"})`;

    return isTransient(error.status)
      ? new ModelUnavailableError(label)
      : new ModelFaultError(label);
  }

  // Not an answer from Azure at all. In practice this is the managed
  // identity failing to get a token, which the SDK passes on as it found it,
  // so the cause's own name is the useful part.
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : undefined;

  return new ModelFaultError(
    `The call to Azure could not be made (${kind}${cause ? `, caused by ${cause.constructor.name}` : ""})`,
  );
}

/** Azure refuses a filtered prompt with a 400 whose code says so. */
function isContentFilter(error: unknown): boolean {
  return error instanceof APIError && error.status === 400 && error.code === "content_filter";
}

/**
 * The language model behind the Acme Assistant, as the API sees it.
 *
 * A port with adapters, chosen once at boot in model.module.ts, the same way
 * PhotoStorage and MailSender are. The turn loop depends on this and nothing
 * else, so it can be driven in tests by a model that says whatever a test
 * needs it to say, including the things a real one must never be trusted not
 * to say.
 *
 * One call is one step of a conversation. The model either asks for a single
 * lookup or gives its final answer. It never touches the database and never
 * sees a client id: it names a lookup, and the API decides what that returns.
 */

/** A lookup the model may ask for. `parameters` is a JSON Schema object. */
export interface ModelToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export type ModelInputItem =
  | { type: "message"; role: "system" | "user" | "assistant"; text: string }
  /** What a lookup returned, for the call the model made. */
  | { type: "tool_result"; callId: string; output: string }
  /**
   * Something an adapter handed back to be sent again unchanged.
   *
   * A stateless provider needs its own earlier output replayed to continue a
   * turn. The loop does not read these; it only returns them in order.
   */
  | { type: "provider"; item: unknown };

export interface ModelToolCall {
  callId: string;
  name: string;
  /** Unvalidated. Whatever the model wrote. */
  arguments: unknown;
}

export type ModelStep =
  | { kind: "tool_call"; call: ModelToolCall; replay: unknown[] }
  /** The model's final answer, as parsed JSON and otherwise unchecked. */
  | { kind: "final"; answer: unknown; replay: unknown[] }
  /** The provider declined to answer, for example a content filter. */
  | { kind: "refused" };

export interface ModelRequest {
  input: ModelInputItem[];
  tools: ModelToolDefinition[];
  /** False on the last step of a turn, when only an answer is acceptable. */
  allowTools: boolean;
  /** JSON Schema the final answer must follow, where the provider enforces one. */
  answerSchema?: Record<string, unknown>;
  signal: AbortSignal;
}

/** The model could not be reached or did not answer in time. */
export class ModelUnavailableError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "ModelUnavailableError";
  }
}

/**
 * The model answered, and what it said means it will keep failing until a
 * person fixes something: the deployment name is wrong, the identity has no
 * permission or no token, or the request itself was rejected.
 *
 * Deliberately not a ModelUnavailableError. Waiting does not cure any of
 * these, so the turn records it as an internal failure, which is logged as an
 * error and raises the alert. The client is told the same thing either way.
 */
export class ModelFaultError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "ModelFaultError";
  }
}

export abstract class AssistantModel {
  /** Recorded with each stored turn, so a review knows what answered. */
  abstract readonly name: string;

  abstract respond(request: ModelRequest): Promise<ModelStep>;
}

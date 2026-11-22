import type { AssistantTurn, AssistantTurnRequest } from "@app/contracts";
import {
  FINAL_ANSWER_JSON_SCHEMA,
  finalAnswerSchema,
  proseProblem,
  type FinalAnswer,
  proseFinding,
} from "./final-answer.js";
import {
  ModelUnavailableError,
  type AssistantModel,
  type ModelInputItem,
  type ModelRequest,
  type ModelStep,
} from "./model/assistant-model.js";
import {
  PROMPT_VERSION,
  repairPrompt,
  SYSTEM_PROMPT,
  contextBlock,
} from "./system-prompt.js";
import { assembleTurn, offTopicTurn, unavailableTurn } from "./turn-assembly.js";
import {
  TOOL_DEFINITIONS,
  TurnTools,
  type ToolCallRecord,
  type TurnLookups,
} from "./turn-tools.js";

/**
 * How many model calls a turn may spend getting to an answer, the last of
 * them with lookups switched off so it has to be one. The model asks for one
 * lookup at a time, so this is also three lookups, which is why one product
 * search carries several queries.
 *
 * A rejected sentence earns one more call on top of these, to say it again.
 */
export const MAX_MODEL_CALLS = 4;

/** How long a client waits before being told the assistant is unavailable. */
export const TURN_DEADLINE_MS = 20_000;

/**
 * How the turn ended, for review.
 *  - `ok`: the sentence was shown as written.
 *  - `repaired`: the first sentence was rejected and the second was shown.
 *  - `fallback`: no usable sentence, so a notice stands in for it.
 *  - `capped`: the model kept asking for lookups and never answered.
 */
export type TurnVerdict =
  | "ok"
  | "repaired"
  | "fallback"
  | "capped"
  | "off_topic"
  | "refused"
  | "unavailable";

/** Everything worth keeping about how a reply was produced. */
export interface TurnRecord {
  toolCalls: ToolCallRecord[];
  /** What the model returned at each step, as it returned it. */
  modelOutput: unknown[];
  verdict: TurnVerdict;
  model: string;
  promptVersion: string;
  modelCalls: number;
  latencyMs: number;
  /**
   * Why the turn ended `unavailable`, when it did.
   *
   * `model` is the model being unreachable or too slow, which is expected
   * now and then. `internal` is anything else, and is a defect to look at:
   * the client is told the same thing either way, so without this a bug
   * here would look exactly like an outage.
   */
  failure?: { kind: "model" | "internal"; message: string };
}

export interface TurnOutcome {
  turn: AssistantTurn;
  record: TurnRecord;
}

/**
 * Produces one reply.
 *
 * Whatever the model does, this returns a turn the app can show. A model
 * that states a price has its sentence replaced. One that asks for lookups
 * forever is cut off. One that cannot be reached, or is too slow, yields a
 * plain "unavailable". None of those is an error to the client, and none can
 * put a figure on screen that a lookup did not supply.
 */
export async function runTurn(
  deps: {
    model: AssistantModel;
    lookups: TurnLookups;
    now?: Date;
    deadlineMs?: number;
  },
  request: AssistantTurnRequest,
): Promise<TurnOutcome> {
  const started = Date.now();
  const tools = new TurnTools(deps.lookups, request.cart);
  const modelOutput: unknown[] = [];
  let modelCalls = 0;

  const finish = (
    turn: AssistantTurn,
    verdict: TurnVerdict,
    failure?: TurnRecord["failure"],
  ): TurnOutcome => ({
    turn,
    record: {
      ...(failure ? { failure } : {}),
      toolCalls: tools.calls,
      modelOutput,
      verdict,
      model: deps.model.name,
      promptVersion: PROMPT_VERSION,
      modelCalls,
      latencyMs: Date.now() - started,
    },
  });

  const deadline = AbortSignal.timeout(deps.deadlineMs ?? TURN_DEADLINE_MS);

  const ask = async (
    input: ModelInputItem[],
    allowTools: boolean,
  ): Promise<ModelStep> => {
    modelCalls += 1;

    const modelRequest: ModelRequest = {
      input,
      tools: TOOL_DEFINITIONS,
      allowTools,
      answerSchema: FINAL_ANSWER_JSON_SCHEMA,
      signal: deadline,
    };

    // Raced against the deadline as well as passed to the model, because a
    // model that ignores its signal must not be able to hold a client waiting.
    const step = await Promise.race([
      deps.model.respond(modelRequest),
      new Promise<never>((_resolve, reject) => {
        const expire = () =>
          reject(new ModelUnavailableError("The model did not answer in time."));
        if (deadline.aborted) expire();
        else deadline.addEventListener("abort", expire, { once: true });
      }),
    ]);

    modelOutput.push(step);
    return step;
  };

  const firstTurn = request.history.length === 0;
  const assemble = (answer: Pick<FinalAnswer, "show" | "chips">, text: string | null) =>
    assembleTurn({ answer, text, tools, firstTurn });

  try {
    const input = await openingInput(deps.lookups, tools, request, deps.now ?? new Date());

    for (let call = 1; call <= MAX_MODEL_CALLS; call += 1) {
      const allowTools = call < MAX_MODEL_CALLS;
      const step = await ask(input, allowTools);

      if (step.kind === "refused") return finish(offTopicTurn(firstTurn), "refused");

      if (step.kind === "tool_call") {
        // Asked for a lookup when only an answer was acceptable.
        if (!allowTools) break;

        const output = await tools.execute(step.call);
        input.push(
          ...step.replay.map((item): ModelInputItem => ({ type: "provider", item })),
          { type: "tool_result", callId: step.call.callId, output },
        );
        continue;
      }

      const answer = finalAnswerSchema.safeParse(step.answer);

      if (answer.success && answer.data.intent === "off_topic") {
        return finish(offTopicTurn(firstTurn), "off_topic");
      }

      if (answer.success && proseProblem(answer.data.text) === null) {
        return finish(assemble(answer.data, answer.data.text), "ok");
      }

      // One chance to say it again without the figure, outside the four.
      input.push(
        ...step.replay.map((item): ModelInputItem => ({ type: "provider", item })),
        {
          type: "message",
          role: "system",
          text: repairPrompt(answer.success ? proseFinding(answer.data.text) : null),
        },
      );
      const retry = await ask(input, false);
      const repaired =
        retry.kind === "final" ? finalAnswerSchema.safeParse(retry.answer) : null;

      if (repaired?.success && repaired.data.intent === "off_topic") {
        return finish(offTopicTurn(firstTurn), "off_topic");
      }

      if (repaired?.success && proseProblem(repaired.data.text) === null) {
        return finish(assemble(repaired.data, repaired.data.text), "repaired");
      }

      // Keep the cards the model chose, from whichever answer parsed.
      const cards = repaired?.success
        ? repaired.data
        : answer.success
          ? answer.data
          : { show: [], chips: [] };

      return finish(assemble(cards, null), "fallback");
    }

    return finish(assemble({ show: [], chips: [] }, null), "capped");
  } catch (error) {
    // Unreachable, too slow, or failed in a way nobody planned for. The
    // client is told the same thing in each case, and no half-built cart
    // proposal goes with it. Which of them it was is kept for whoever reads
    // the record: the error's kind and message, never what the client typed.
    return finish(unavailableTurn(firstTurn), "unavailable", {
      kind: error instanceof ModelUnavailableError ? "model" : "internal",
      message: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
    });
  }
}

/**
 * What the model is given before it says anything.
 *
 * The ids a device sent, for the cart and for the cards earlier replies
 * showed, are looked up under the client's scope first. Only the ones that
 * resolve are named to the model or usable in a cart, so an id belonging to
 * another client's product is as good as an id that does not exist.
 */
async function openingInput(
  lookups: TurnLookups,
  tools: TurnTools,
  request: AssistantTurnRequest,
  now: Date,
): Promise<ModelInputItem[]> {
  const shownIds = request.history.flatMap((message) => message.shownProductIds ?? []);
  const cartIds = request.cart.map((line) => line.productId);

  const [products, client, addresses, account] = await Promise.all([
    lookups.productsById([...new Set([...cartIds, ...shownIds])]),
    lookups.client(),
    lookups.addresses(),
    lookups.account(),
  ]);

  tools.remember(products);

  const named = (productId: string) => {
    const name = tools.nameOf(productId);
    return name ? [{ name, productId }] : [];
  };

  const context = contextBlock({
    client,
    addressLabels: addresses.map((address) => address.label),
    ...(account.accountManagerName
      ? { accountManagerName: account.accountManagerName }
      : {}),
    cart: request.cart.flatMap((line) =>
      named(line.productId).map((product) => ({ ...product, quantity: line.quantity })),
    ),
    shown: request.history
      .map((message) => (message.shownProductIds ?? []).flatMap(named))
      .filter((shown) => shown.length > 0),
    now,
  });

  return [
    { type: "message", role: "system", text: SYSTEM_PROMPT },
    { type: "message", role: "system", text: context },
    ...request.history
      .filter((message) => message.text.trim())
      .map(
        (message): ModelInputItem => ({
          type: "message",
          role: message.role,
          text: message.text,
        }),
      ),
    { type: "message", role: "user", text: request.message },
  ];
}

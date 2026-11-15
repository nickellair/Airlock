import {
  AssistantModel,
  type ModelInputItem,
  type ModelRequest,
  type ModelStep,
} from "./assistant-model.js";

type Script = ModelStep[] | ((request: ModelRequest) => ModelStep | Promise<ModelStep>);

/**
 * A model that says what it is told to.
 *
 * For tests it is the adversary: a test queues what a misbehaving model would
 * emit, a price in a sentence, a product nobody looked up, a lookup that never
 * ends, and asserts that the API holds regardless. That is the only way to
 * test the rules that matter, because a real model usually behaves.
 *
 * With nothing queued it does the plainest useful thing, so a developer with
 * no Azure account can open the chat and see cards: it searches the client's
 * range for what was typed and shows what it found.
 */
export class ScriptedModel extends AssistantModel {
  readonly name = "scripted";

  /** Every request received, oldest first. */
  readonly requests: ModelRequest[] = [];

  private queue: ModelStep[] = [];
  private decide: ((request: ModelRequest) => ModelStep | Promise<ModelStep>) | null = null;

  /** Replaces whatever was queued. A function answers every call until replaced. */
  script(script: Script): void {
    if (typeof script === "function") {
      this.decide = script;
      this.queue = [];
    } else {
      this.decide = null;
      this.queue = [...script];
    }
  }

  reset(): void {
    this.queue = [];
    this.decide = null;
    this.requests.length = 0;
  }

  async respond(request: ModelRequest): Promise<ModelStep> {
    this.requests.push(request);

    if (this.decide) return this.decide(request);

    return this.queue.shift() ?? unscripted(request);
  }
}

function unscripted(request: ModelRequest): ModelStep {
  const results = request.input.filter((item) => item.type === "tool_result");

  if (results.length === 0 && request.allowTools) {
    return {
      kind: "tool_call",
      call: {
        callId: "scripted-search",
        name: "search_products",
        arguments: { queries: [lastUserMessage(request.input)] },
      },
      replay: [],
    };
  }

  return {
    kind: "final",
    answer: {
      intent: "answer",
      text: "Here is what I found on your list.",
      show: refsIn(results.at(-1)?.output ?? ""),
      chips: ["browse_products"],
    },
    replay: [],
  };
}

function lastUserMessage(input: readonly ModelInputItem[]): string {
  const message = input.findLast(
    (item) => item.type === "message" && item.role === "user",
  );
  return message?.type === "message" ? message.text : "";
}

/** The block references a lookup's output offered, in order. */
function refsIn(output: string): string[] {
  return [...output.matchAll(/"ref":"([^"]+)"/g)].map((match) => match[1]!);
}

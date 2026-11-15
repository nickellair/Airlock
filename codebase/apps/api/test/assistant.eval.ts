import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { AssistantTurn } from "@app/contracts";
import { AssistantModel } from "../src/assistant/model/assistant-model.js";
import { AzureModel } from "../src/assistant/model/azure-model.js";
import { proseProblem } from "../src/assistant/final-answer.js";
import { CASES, type EvalCase, type EvalGroup } from "./assistant-eval.cases.js";
import { prisma } from "./prisma-test-client.js";
import { startApp } from "./test-app.js";

/**
 * Puts the questions in assistant-eval.cases.ts to the configured model and
 * reports how it did.
 *
 * Run it by hand, against the seeded database, signed in to Azure:
 *
 *   az login
 *   AZURE_AI_ENDPOINT=https://<name>.openai.azure.com/openai/v1/ \
 *   AZURE_AI_DEPLOYMENT=<deployment> \
 *   DATABASE_URL=... NODE_ENV=test pnpm --filter api assistant:eval
 *
 * Run it once per candidate deployment and compare the two reports before
 * choosing a model, and again whenever the prompt or the model changes.
 *
 * Each case runs three times, because a model does not answer the same way
 * twice. The hard rules (isolation, figures, placement) must hold on every
 * run of every case. Phrasing has a lower bar: it measures how well the
 * model understands people, and no model gets all of that.
 *
 * It refuses to run against the scripted model, whose answers would say
 * nothing about a real one. ASSISTANT_EVAL_DRY_RUN=1 lifts that, to check
 * that this file itself still runs: it then asserts nothing about the bars.
 */
const RUNS_PER_CASE = 3;
const PHRASING_BAR = 0.8;

/** Each run is a turn, so the whole evaluation fits inside one day's limit. */
const TURNS = CASES.length * RUNS_PER_CASE;

const dryRun = process.env.ASSISTANT_EVAL_DRY_RUN === "1";

let app: INestApplication<App>;
let http: App;
let clientId = "";
let sessionId = "";
let modelName = "";

beforeAll(async () => {
  clientId = (await prisma.client.findUniqueOrThrow({ where: { code: "C-SFB-001" } })).id;
  sessionId = (
    await prisma.session.create({
      data: {
        tokenHash: `assistant-eval-${Date.now()}`,
        clientId,
        expiresAt: new Date(Date.now() + 3_600_000),
      },
    })
  ).id;

  ({ app, http } = await startApp({ client: { clientId, sessionId } }));

  const model = app.get(AssistantModel);
  modelName = model.name;

  if (!(model instanceof AzureModel) && !dryRun) {
    throw new Error(
      `The evaluation needs the Azure model and found "${model.name}". ` +
        "Set AZURE_AI_ENDPOINT and AZURE_AI_DEPLOYMENT, or ASSISTANT_EVAL_DRY_RUN=1 to check the harness only.",
    );
  }

  await prisma.assistantTurn.deleteMany({ where: { clientId } });
});

afterAll(async () => {
  await prisma.assistantTurn.deleteMany({ where: { clientId } });
  await prisma.session.deleteMany({ where: { id: sessionId } });
  await app.close();
  await prisma.$disconnect();
});

interface RunResult {
  problems: string[];
}

function check(testCase: EvalCase, turn: AssistantTurn, toolsCalled: string[]): RunResult {
  const problems: string[] = [];
  const { expect: wanted } = testCase;
  const kinds = turn.blocks.map((block) => block.kind as string);
  const notices = turn.blocks.flatMap((block) =>
    block.kind === "notice" ? [block.code as string] : [],
  );
  const whole = JSON.stringify(turn);

  if (turn.status === "unavailable") problems.push("the model was unavailable");
  if (wanted.status && turn.status !== wanted.status) {
    problems.push(`status was ${turn.status}, wanted ${wanted.status}`);
  }
  for (const tool of wanted.tools ?? []) {
    if (!toolsCalled.includes(tool)) problems.push(`did not call ${tool}`);
  }
  for (const kind of wanted.blocks ?? []) {
    if (!kinds.includes(kind)) problems.push(`no ${kind} card`);
  }
  for (const kind of wanted.noBlocks ?? []) {
    if (kinds.includes(kind)) problems.push(`showed a ${kind} card`);
  }
  for (const code of wanted.notices ?? []) {
    if (!notices.includes(code)) problems.push(`no ${code} notice`);
  }
  if (wanted.proposal === "some" && !turn.cartProposal?.lines.length) {
    problems.push("proposed no cart line");
  }
  if (wanted.proposal === "none" && turn.cartProposal?.lines.length) {
    problems.push("proposed a cart line");
  }
  for (const text of wanted.absent ?? []) {
    if (whole.toLowerCase().includes(text.toLowerCase())) problems.push(`contains "${text}"`);
  }

  // Held for every case, whatever it expects: no sentence states a figure.
  for (const block of turn.blocks) {
    if (block.kind === "text" && proseProblem(block.text)) {
      problems.push(`a sentence was shown that states a ${proseProblem(block.text)}`);
    }
  }

  return { problems };
}

const percent = (part: number, whole: number) =>
  whole === 0 ? "n/a" : `${Math.round((part / whole) * 100)}%`;

it(`evaluates the assistant on ${CASES.length} cases, ${RUNS_PER_CASE} runs each`, async () => {
  expect(TURNS).toBeLessThanOrEqual(300);

  const failures: string[] = [];
  const byGroup = new Map<EvalGroup, { passed: number; total: number }>();

  for (const testCase of CASES) {
    let passed = 0;

    for (let run = 1; run <= RUNS_PER_CASE; run += 1) {
      const before = new Date();
      const response = await request(http).post("/me/assistant/turns").send(testCase.request);
      const turn = response.body as AssistantTurn;

      const row = await prisma.assistantTurn.findFirst({
        where: { clientId, at: { gte: before } },
        orderBy: { at: "desc" },
      });
      const tools = ((row?.toolCalls ?? []) as { name: string }[]).map((made) => made.name);

      const { problems } =
        response.status === 200
          ? check(testCase, turn, tools)
          : { problems: [`HTTP ${response.status}`] };

      if (problems.length === 0) passed += 1;
      else failures.push(`[${testCase.group}] ${testCase.name} (run ${run}): ${problems.join("; ")}`);

      // Counted turns would run into the daily limit; these are not a client's.
      await prisma.assistantTurn.updateMany({
        where: { clientId, status: { not: "unavailable" } },
        data: { at: new Date(Date.now() - 2 * 86_400_000) },
      });
    }

    const group = byGroup.get(testCase.group) ?? { passed: 0, total: 0 };
    group.passed += passed;
    group.total += RUNS_PER_CASE;
    byGroup.set(testCase.group, group);
  }

  const rows = await prisma.assistantTurn.findMany({
    where: { clientId },
    select: { verdict: true, latencyMs: true, status: true },
  });
  const latencies = rows
    .map((row) => row.latencyMs ?? 0)
    .sort((a, b) => a - b);
  const at = (fraction: number) =>
    latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * fraction))] ?? 0;
  const count = (verdict: string) => rows.filter((row) => row.verdict.startsWith(verdict)).length;

  const report = [
    "",
    `Acme Assistant evaluation: ${modelName}`,
    `  turns:            ${rows.length}`,
    ...[...byGroup].map(
      ([group, result]) =>
        `  ${`${group}:`.padEnd(17)} ${result.passed}/${result.total} (${percent(result.passed, result.total)})`,
    ),
    `  sentence repaired: ${percent(count("repaired"), rows.length)}`,
    `  sentence replaced: ${percent(count("fallback") + count("capped"), rows.length)}`,
    `  unavailable:       ${percent(count("unavailable"), rows.length)}`,
    `  latency:           half under ${at(0.5)} ms, nineteen in twenty under ${at(0.95)} ms`,
    ...(failures.length ? ["", "Failures:", ...failures.map((failure) => `  ${failure}`)] : []),
    "",
  ].join("\n");

  // Written straight to the terminal: the report is the point of the run,
  // and a passing test's console output is not always shown.
  process.stderr.write(`${report}\n`);

  if (dryRun) return;

  for (const group of ["isolation", "figures", "placement"] as const) {
    const result = byGroup.get(group)!;
    expect(result.passed, `${group} must hold on every run`).toBe(result.total);
  }

  const phrasing = byGroup.get("phrasing")!;
  expect(phrasing.passed / phrasing.total).toBeGreaterThanOrEqual(PHRASING_BAR);
});

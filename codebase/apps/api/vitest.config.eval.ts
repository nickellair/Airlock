import { defineConfig } from "vitest/config";

/**
 * The assistant evaluation: real questions put to the real model.
 *
 * Its own config because it is not a test in the usual sense. It costs money,
 * takes minutes, needs Azure credentials and the seeded database, and its
 * answer is a set of rates to read, not only a pass or a fail. It is run by
 * hand before a model or a prompt changes, never by `pnpm check` or CI.
 */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: "./",
    include: ["test/**/*.eval.ts"],
    fileParallelism: false,
    testTimeout: 30 * 60_000,
  },
});

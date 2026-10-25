import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: "./",
    include: ["**/*.e2e-spec.ts"],
    /**
     * One database, shared by every suite here, so the files cannot run at the
     * same time: the write suites create and delete rows that the read suites
     * count. Vitest runs files in parallel by default, which made the read
     * assertions fail intermittently depending on who got there first.
     */
    fileParallelism: false,

    /**
     * Vitest's 5s default is a unit-test budget, and these are not unit tests.
     *
     * The heaviest case walks all 17,302 approved lines back through 2,137
     * paginated repository calls — work proportional to the dataset, which the
     * October union grew from 2 clients to 891. It measures 4.4s on a laptop
     * and the suite runs about twice as slow on a hosted agent, so it passed
     * here and timed out in CI.
     *
     * Raised for the whole suite rather than that one test: the same
     * laptop-to-agent ratio applies to every file here, and pinning it to the
     * one case that happened to cross the line first would just move the
     * failure to the next dataset that grows.
     */
    testTimeout: 30_000,
  },
});

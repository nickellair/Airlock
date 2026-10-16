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
  },
});

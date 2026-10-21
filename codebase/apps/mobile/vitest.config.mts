// .mts, not .ts: the package is CommonJS (eslint.config.js needs that), and
// Vite warns when it loads ESM syntax from a .ts under a CJS package.

import path from "node:path";
import { defineConfig } from "vitest/config";

/**
 * Pure modules only: formatting and the data-seam selectors.
 *
 * Deliberately no component rendering. That needs jest-expo or
 * @testing-library/react-native plus a React Native transform, which is a lot
 * of configuration for a phase whose output is static screens — and a snapshot
 * of a design still under review is a liability, not a safety net.
 *
 * What this does cover is the one thing that can be SILENTLY wrong in a UI
 * phase: money formatting. It is a pure function, so it is cheap to pin.
 */
export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});

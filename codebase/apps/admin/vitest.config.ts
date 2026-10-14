import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  test: {
    // Tailwind only runs through the Turbopack rule in next.config.ts — there
    // is no PostCSS config — so asking vitest to process CSS would do nothing
    // useful and cost time.
    css: false,
    // Node by default; a component test opts into jsdom with a docblock:
    //   // @vitest-environment jsdom
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});

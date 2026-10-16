import path from "node:path";
import type { NextConfig } from "next";

/**
 * One .env at the workspace root is the config contract (.env.example), the
 * same file the API reads. Next only looks inside this app by default, so it
 * is loaded here instead of being duplicated or symlinked.
 */
try {
  process.loadEnvFile(path.resolve(import.meta.dirname, "../../.env"));
} catch {
  // CI and the Docker runtime supply the environment directly.
}

const nextConfig: NextConfig = {
  // Emits a self-contained server bundle for the Docker runtime stage.
  output: "standalone",
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

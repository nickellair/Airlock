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

const API_URL = process.env.API_URL ?? "http://localhost:3001";

const nextConfig: NextConfig = {
  /**
   * Uploaded product photos are stored by the API, not in this app's public
   * folder, so `/media/products/...` is proxied through to it.
   *
   * Proxying rather than storing an absolute URL keeps the database free of
   * environment-specific hostnames: a product's imageUrl is the same string
   * in development and production. Everything else under /media is the
   * category artwork that ships with this app and is served from public/.
   */
  async rewrites() {
    return [
      {
        source: "/media/products/:path*",
        destination: `${API_URL}/media/products/:path*`,
      },
    ];
  },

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

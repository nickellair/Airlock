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

/**
 * Uploaded product photos are proxied to the API, but **not from here**.
 *
 * A `rewrites()` entry would be the obvious way to do it and is a trap:
 * rewrites are evaluated during `next build`, so API_URL would be baked
 * into the image and one image could no longer serve every environment —
 * the exact thing the NEXT_PUBLIC_ note below warns about. The proxy is a
 * route handler instead: src/app/media/products/[...path]/route.ts.
 *
 * Everything else under /media is the category artwork that ships with this
 * app and is served straight from public/.
 */
const nextConfig: NextConfig = {
  // Emits a self-contained server bundle for the Docker runtime stage.
  output: "standalone",
  /* config options here */
  cacheComponents: true,
  experimental: {
    // Set by `next upgrade --agent=security` when moving 16.4.0 to 16.4.3,
    // which closed a published advisory. It records how the upgrade was done.
    agentUpgrade: "security",
  },
  partialPrefetching: true,
  /*
   * The Docs split into two guides on 11 Dec 2026, and the four articles that
   * existed before it moved under /docs/admin. These keep links and bookmarks
   * to the old addresses working. The list is closed on purpose: an article
   * added since never had an old address, and a pattern matching any slug
   * would also catch /docs/admin and /docs/mobile themselves.
   *
   * The two bare section paths have no page of their own, so they go to the
   * index, where both guides are listed.
   */
  redirects() {
    return [
      {
        source:
          "/docs/:slug(user-management|client-management|product-management|order-management)",
        destination: "/docs/admin/:slug",
        permanent: true,
      },
      {
        source: "/docs/:section(admin|mobile)",
        destination: "/docs",
        permanent: false,
      },
    ];
  },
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

import { apiUrl } from "@/lib/api/client";

/**
 * Uploaded product photos, proxied to the API.
 *
 * This was a `next.config.ts` rewrite, which was wrong in a way that only
 * showed up on the way to production: **rewrites are evaluated at build
 * time**, so `API_URL` was baked into the build artifacts. The image built
 * on a laptop carried `http://localhost:3001`, and every product photo in
 * production would have resolved to nothing inside the container.
 *
 * A route handler reads the variable per request instead, which is what the
 * rest of this app already does and what the engineering rules require:
 * config arrives at `docker run` time, so one image serves every
 * environment.
 *
 * Deliberately not behind the session guard — the middleware excludes
 * `/media/` for this reason. These are product pictures, the customer app
 * renders them too, and the key is a content hash nobody can guess. The
 * API's own route is open for the same reason.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  const key = path.map(encodeURIComponent).join("/");

  const response = await fetch(apiUrl(`/media/products/${key}`), {
    // The key changes whenever the bytes do, so a stored photo is immutable
    // and the far-future cache header below is safe. Nothing to revalidate.
    cache: "no-store",
  });

  if (!response.ok) return new Response(null, { status: response.status });

  return new Response(response.body, {
    status: 200,
    headers: {
      "content-type": response.headers.get("content-type") ?? "image/webp",
      "cache-control":
        response.headers.get("cache-control") ??
        "public, max-age=31536000, immutable",
    },
  });
}

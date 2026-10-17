import "server-only";
import { apiUrl, authorization } from "./client";

/**
 * Handing an API download straight to the browser.
 *
 * Spreadsheets are the one thing this app does not turn into a view model:
 * the bytes and the file name are both the API's, and re-wrapping them here
 * would only risk disagreeing with the importer about the columns. So a
 * route handler streams the response through, keeping the content type and
 * the `content-disposition` the API set — the file name in that header is
 * what the browser saves it as.
 *
 * It is a route handler rather than a `next.config` rewrite because a rewrite
 * is a dumb pipe: when a real session arrives there has to be somewhere to
 * attach it, and somewhere to turn "not signed in" into a redirect rather
 * than a downloaded error page.
 */
export async function proxyDownload(
  path: string,
  search: URLSearchParams,
): Promise<Response> {
  const url = apiUrl(path);
  for (const [key, value] of search) url.searchParams.set(key, value);

  const response = await fetch(url, {
    cache: "no-store",
    headers: await authorization(),
  });

  if (!response.ok) {
    // The API's error envelope is JSON; a failed download should not land in
    // the browser's downloads folder as a file full of it.
    return new Response(null, { status: response.status });
  }

  return new Response(response.body, {
    status: 200,
    headers: {
      "content-type":
        response.headers.get("content-type") ?? "application/octet-stream",
      "content-disposition":
        response.headers.get("content-disposition") ?? "attachment",
      "cache-control": "no-store",
    },
  });
}

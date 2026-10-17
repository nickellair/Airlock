import { proxyDownload } from "@/lib/api/download";

/**
 * Export a list as a spreadsheet.
 *
 * The query string is passed through untouched: `format`, `scope`, and — for
 * `scope=view` — whatever search and filters were on screen. The API decides
 * what those mean, so "this view" means the same thing here as it does on the
 * screen the Export button sits on.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ kind: string }> },
) {
  const { kind } = await params;
  const { searchParams } = new URL(request.url);

  return proxyDownload(`/exports/${encodeURIComponent(kind)}`, searchParams);
}

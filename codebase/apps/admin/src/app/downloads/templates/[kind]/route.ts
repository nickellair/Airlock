import { proxyDownload } from "@/lib/api/download";

/** The blank import template: the right columns and two example rows. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ kind: string }> },
) {
  const { kind } = await params;
  const { searchParams } = new URL(request.url);

  return proxyDownload(
    `/exports/templates/${encodeURIComponent(kind)}`,
    searchParams,
  );
}

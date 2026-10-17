import { proxyDownload } from "@/lib/api/download";

/**
 * The rows an import skipped, in the template's own columns.
 *
 * The spec's last step: "Download skipped rows to fix and re-upload." The
 * file carries a Reason column the importer ignores, so a corrected copy
 * goes straight back in.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ runId: string }> },
) {
  const { runId } = await params;
  const { searchParams } = new URL(request.url);

  return proxyDownload(
    `/exports/runs/${encodeURIComponent(runId)}/skipped`,
    searchParams,
  );
}

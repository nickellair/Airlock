import { guidePdfBase64, guidePdfFilename } from "@/lib/docs/guide-pdf-cache";
import { DOCS_SECTIONS, isDocsSectionId } from "@/lib/docs/sections";

/**
 * A whole guide as a PDF: /docs/admin/download and /docs/mobile/download.
 *
 * Prerendered for every section, like the article pages, so the file is made
 * during `next build` and the container only ever serves it. Behind the same
 * session check as the rest of the console, through middleware.
 */
export async function generateStaticParams() {
  return DOCS_SECTIONS.map((section) => ({ section: section.id }));
}

export async function GET(
  _request: Request,
  { params }: RouteContext<"/docs/[section]/download">,
) {
  const { section } = await params;
  if (!isDocsSectionId(section)) return new Response("Not found", { status: 404 });

  const pdf = Buffer.from(await guidePdfBase64(section), "base64");

  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${guidePdfFilename(section)}"`,
    },
  });
}

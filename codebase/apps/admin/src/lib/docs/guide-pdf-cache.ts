import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { cacheLife } from "next/cache";
import { listArticles } from "./articles";
import { renderGuidePdf } from "./guide-pdf";
import { readPdfTokens } from "./pdf-tokens";
import { DOCS_SECTIONS, type DocsSectionId } from "./sections";

/**
 * One guide's PDF, made at build time.
 *
 * Cached for the same reason the articles are (see articles.ts): the runtime
 * image has no `src/content`, no globals.css and no font files to read, so
 * the PDF has to be finished before the image is built. `max`, because it
 * cannot change without a new build.
 *
 * Base64 rather than bytes, because a `use cache` result is serialized and a
 * string is the one form that is certain to survive it unchanged.
 */
export async function guidePdfBase64(section: DocsSectionId): Promise<string> {
  "use cache";
  cacheLife("max");

  const guide = DOCS_SECTIONS.find((entry) => entry.id === section);
  if (!guide) throw new Error(`No docs section ${section}`);

  const articles = (await listArticles()).filter(
    (article) => article.section === section,
  );
  const css = await fs.readFile(
    path.join(process.cwd(), "src", "app", "globals.css"),
    "utf8",
  );

  const pdf = await renderGuidePdf({
    guide,
    articles,
    tokens: readPdfTokens(css),
  });

  return pdf.toString("base64");
}

/** What the browser saves it as, for example airlock-mobile-app-guide.pdf. */
export function guidePdfFilename(section: DocsSectionId): string {
  const guide = DOCS_SECTIONS.find((entry) => entry.id === section);
  const slug = (guide?.title ?? section).toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return `airlock-${slug}.pdf`;
}

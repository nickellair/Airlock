import fs from "node:fs/promises";
import path from "node:path";
import { compile, run } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import * as runtime from "react/jsx-runtime";
import { describe, expect, it } from "vitest";
import { renderGuidePdf, type PdfArticle } from "./guide-pdf";
import { readPdfTokens } from "./pdf-tokens";
import { DOCS_SECTIONS } from "./sections";

/**
 * Every guide renders to a PDF, from the real articles.
 *
 * The PDF has its own element map, and an element an article uses that the
 * map lacks reaches react-pdf as a bare tag name and fails the whole guide.
 * That would otherwise surface only in `next build`, so every guide is
 * rendered here for real.
 */

const DOCS_DIR = path.join(import.meta.dirname, "../../content/docs");
const GLOBALS_CSS = path.join(import.meta.dirname, "../../app/globals.css");

async function articlesIn(section: string): Promise<PdfArticle[]> {
  const files = (await fs.readdir(path.join(DOCS_DIR, section)))
    .filter((file) => file.endsWith(".mdx"))
    .sort();

  return Promise.all(
    files.map(async (file) => {
      const code = String(
        await compile(await fs.readFile(path.join(DOCS_DIR, section, file)), {
          outputFormat: "function-body",
          development: false,
          remarkPlugins: [remarkGfm],
        }),
      );
      const loaded = (await run(code, { ...runtime, baseUrl: import.meta.url })) as {
        default: PdfArticle["Content"];
        meta: PdfArticle["meta"] & { order?: number };
      };

      return { meta: loaded.meta, Content: loaded.default };
    }),
  ).then((articles) =>
    // The guide's own reading order, as the Docs pages list it.
    articles.sort(
      (a, b) =>
        ((a.meta as { order?: number }).order ?? Infinity) -
        ((b.meta as { order?: number }).order ?? Infinity),
    ),
  );
}

describe("the guide PDFs", () => {
  for (const section of DOCS_SECTIONS) {
    it(`renders the ${section.title}`, { timeout: 30_000 }, async () => {
      const pdf = await renderGuidePdf({
        guide: section,
        articles: await articlesIn(section.id),
        tokens: readPdfTokens(await fs.readFile(GLOBALS_CSS, "utf8")),
      });

      expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
      expect(pdf.length).toBeGreaterThan(10_000);
    });
  }
});

describe("the PDF colours", () => {
  it("resolves every token through var() to a Light theme value", async () => {
    const tokens = readPdfTokens(await fs.readFile(GLOBALS_CSS, "utf8"));

    for (const [name, value] of Object.entries(tokens)) {
      expect(value, name).not.toMatch(/var\(/);
      expect(value.length, name).toBeGreaterThan(0);
    }
  });

  it("ignores the darker themes that redefine the same names", () => {
    const css = `:root { --acme-green: one; --acme-gold: g; --acme-ink: i;
      --text-default: var(--acme-ink); --text-muted: m; --border-default: b;
      --surface-sunken: s; --surface-table-head: t; }
      [data-theme="semi-dark"] { --text-muted: wrong; }`;

    expect(readPdfTokens(css).muted).toBe("m");
    expect(readPdfTokens(css).ink).toBe("i");
  });
});

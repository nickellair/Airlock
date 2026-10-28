import fs from "node:fs/promises";
import path from "node:path";
import { compile, run } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import * as runtime from "react/jsx-runtime";
import { describe, expect, it } from "vitest";

/**
 * The contract every article in `src/content/docs` has to keep.
 *
 * Adding an article is dropping a file in a folder, which is the feature and
 * also the risk. Nothing stops somebody dropping in a file that does not
 * compile, or that forgets its `meta`, and the symptom would be an index
 * entry titled after the filename, or a build that fails long after the
 * writing was done. This is what turns that into a failed test instead.
 *
 * It compiles each file for real rather than reading the text, so a broken
 * MDX expression is caught here too. `articles.ts` itself is not imported: it
 * is `server-only` and carries a `use cache` directive, neither of which
 * means anything outside a Next server.
 */

const DOCS_DIR = path.join(import.meta.dirname, "../../content/docs");

async function articleFiles(): Promise<string[]> {
  const files = await fs.readdir(DOCS_DIR);

  return files.filter((file) => file.endsWith(".mdx")).sort();
}

async function metaOf(file: string): Promise<Record<string, unknown>> {
  const source = await fs.readFile(path.join(DOCS_DIR, file));
  const code = String(
    await compile(source, {
      outputFormat: "function-body",
      development: false,
      remarkPlugins: [remarkGfm],
    }),
  );
  const loaded = (await run(code, { ...runtime, baseUrl: import.meta.url })) as {
    meta?: Record<string, unknown>;
  };

  return loaded.meta ?? {};
}

/**
 * Tables shipped as raw pipes once, because MDX is CommonMark and tables are
 * a GitHub-Flavoured Markdown extension. Everything still compiled, every
 * test still passed, and the element map for `table` was quietly dead code.
 * This is the check that would have caught it.
 */
describe("markdown features the articles rely on", () => {
  it("renders a pipe table as a table, not as text", async () => {
    const code = String(
      await compile("| A | B |\n| --- | --- |\n| 1 | 2 |\n", {
        outputFormat: "function-body",
        development: false,
        remarkPlugins: [remarkGfm],
      }),
    );

    expect(code).toContain('"table"');
    expect(code).toContain('"thead"');
  });
});

describe("the docs folder", () => {
  it("has articles in it", async () => {
    expect((await articleFiles()).length).toBeGreaterThan(0);
  });

  it("compiles every article and finds a title and a summary", async () => {
    for (const file of await articleFiles()) {
      const meta = await metaOf(file);

      expect(meta.title, `${file} is missing meta.title`).toBeTypeOf("string");
      expect(meta.summary, `${file} is missing meta.summary`).toBeTypeOf("string");
      expect(String(meta.title).length, `${file} has an empty title`).toBeGreaterThan(0);
      expect(
        String(meta.summary).length,
        `${file} has an empty summary`,
      ).toBeGreaterThan(0);
    }
  });

  it("gives every article its own slug", async () => {
    const slugs = (await articleFiles()).map((file) => file.replace(/\.mdx$/, ""));

    expect(new Set(slugs).size).toBe(slugs.length);
  });

  /**
   * The index and the contents rail read in `order` then title. A duplicate
   * order is not wrong, but it is usually a copy-paste nobody meant.
   */
  it("does not give two articles the same order", async () => {
    const orders: number[] = [];

    for (const file of await articleFiles()) {
      const { order } = await metaOf(file);
      if (typeof order === "number") orders.push(order);
    }

    expect(new Set(orders).size).toBe(orders.length);
  });
});

import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import type { ReactNode } from "react";
import { cacheLife } from "next/cache";
import { compile, run } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import * as runtime from "react/jsx-runtime";
import { DOCS_SECTIONS, type DocsSectionId } from "./sections";

/**
 * The knowledge base, read from `src/content/docs/<section>`.
 *
 * Adding an article is dropping an `.mdx` file in its section's folder
 * (`admin` or `mobile`, see sections.ts). Nothing else: no registry to update,
 * no route to add. That is the whole point of the feature, so the index and
 * the contents rail are both built from the folders rather than from a list
 * somebody has to remember to edit.
 *
 * MDX is compiled here rather than by a bundler plugin. `@next/mdx` wants to
 * route each file as a page, which would mean keeping a separate list for the
 * index anyway, and under Turbopack it constrains remark plugins to string
 * names. Compiling it ourselves is this file, and nothing in next.config.ts.
 */

/** What an article declares about itself, via `export const meta`. */
export interface ArticleMeta {
  title: string;
  /** One sentence. The index shows it, and it is what makes a click correct. */
  summary: string;
  /** Lower comes first. Articles without one sort last, by title. */
  order?: number;
}

export interface Article {
  section: DocsSectionId;
  /** Unique within its section, not across the whole knowledge base. */
  slug: string;
  meta: ArticleMeta;
  Content: (props: {
    components?: Record<string, unknown>;
  }) => ReactNode;
}

const DOCS_DIR = path.join(process.cwd(), "src", "content", "docs");

/**
 * Read the folder and compile every article.
 *
 * Cached, and that is load-bearing rather than an optimisation. The admin
 * builds with `output: "standalone"`, whose runtime image copies only
 * `.next/standalone`, `.next/static` and `public/`, so `src/content` is not
 * copied into it. With `cacheComponents` on, an uncached read here would make the Docs
 * routes dynamic, and a dynamic route would try to read those files in a
 * container that never received them. Cached, the work happens at build time
 * and the result is baked into the prerendered output.
 *
 * It returns compiled *source*, not components: a `use cache` result has to be
 * serializable, and a function is not. Running it is cheap and happens below.
 */
/**
 * Tables are GitHub-Flavoured Markdown, not CommonMark, so MDX ignores them
 * without this and renders the pipes as text. Passing the plugin as a
 * function is only possible because we compile here ourselves; `@next/mdx`
 * under Turbopack would require it named as a string.
 */
async function compiledArticles(): Promise<
  { section: DocsSectionId; slug: string; code: string }[]
> {
  "use cache";
  /*
   * `max`, and this is a correctness setting rather than a tuning one.
   *
   * The default profile revalidates after fifteen minutes, which would send a
   * background refresh back to `fs.readdir` in a container that has no
   * `src/content` to read. The articles cannot change without a new build
   * anyway, and a new build is a new cache, so there is nothing to refresh
   * toward. `max` is the profile for content that only changes on deploy.
   */
  cacheLife("max");

  /*
   * One folder per section, read by name. A folder no section names is not
   * served, and an `.mdx` left loose at the top level is not either: both are
   * caught by articles.test.ts rather than silently published somewhere.
   */
  const files = (
    await Promise.all(
      DOCS_SECTIONS.map(async ({ id }) =>
        (await fs.readdir(path.join(DOCS_DIR, id)))
          .filter((file) => file.endsWith(".mdx"))
          .sort()
          .map((file) => ({ section: id, file })),
      ),
    )
  ).flat();

  return Promise.all(
    files.map(async ({ section, file }) => {
      const source = await fs.readFile(path.join(DOCS_DIR, section, file));

      return {
        section,
        slug: file.replace(/\.mdx$/, ""),
        // `development: false` in both modes, so one jsx runtime serves both.
        code: String(
          await compile(source, {
            outputFormat: "function-body",
            development: false,
            remarkPlugins: [remarkGfm],
          }),
        ),
      };
    }),
  );
}

/** Lower `order` first; anything without one goes last, alphabetically. */
function byOrderThenTitle(a: Article, b: Article): number {
  const left = a.meta.order ?? Number.MAX_SAFE_INTEGER;
  const right = b.meta.order ?? Number.MAX_SAFE_INTEGER;

  return left === right ? a.meta.title.localeCompare(b.meta.title) : left - right;
}

export async function listArticles(): Promise<Article[]> {
  const compiled = await compiledArticles();

  const articles = await Promise.all(
    compiled.map(async ({ section, slug, code }) => {
      const loaded = (await run(code, {
        ...runtime,
        baseUrl: import.meta.url,
      })) as {
        default: Article["Content"];
        meta?: Partial<ArticleMeta>;
      };

      const meta = loaded.meta ?? {};

      return {
        section,
        slug,
        Content: loaded.default,
        meta: {
          // A file with no `meta` still appears rather than vanishing, named
          // after itself. The test in articles.test.ts is what stops it
          // getting as far as a reader.
          title: meta.title ?? slug,
          summary: meta.summary ?? "",
          order: meta.order,
        },
      };
    }),
  );

  return articles.sort(byOrderThenTitle);
}

export async function findArticle(
  section: string,
  slug: string,
): Promise<Article | null> {
  const articles = await listArticles();

  return (
    articles.find(
      (article) => article.section === section && article.slug === slug,
    ) ?? null
  );
}

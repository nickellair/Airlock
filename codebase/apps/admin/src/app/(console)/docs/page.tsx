import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import { listArticles } from "@/lib/docs/articles";
import { DocsNav } from "./_components/docs-nav";

export const metadata = { title: "Docs · airlock Admin" };

/**
 * The knowledge base index.
 *
 * Summaries rather than bare links, deliberately: reaching an article is three
 * clicks from anywhere (account menu, Docs, article), and the summary is what
 * makes the third one the right one rather than a guess.
 */
export default async function DocsPage() {
  const articles = await listArticles();

  return (
    <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
      <DocsNav articles={articles} />

      <div className="min-w-0 flex-1">
        <h2 className="font-display text-[28px] font-bold leading-tight text-ink">
          How airlock works
        </h2>
        <p className="mt-2 max-w-prose text-base leading-7 text-muted">
          Short guides to the parts of the admin panel. Written for anyone who
          uses it, not just the people who set it up.
        </p>

        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {articles.map((article) => (
            <li key={article.slug}>
              <Link
                href={`/docs/${article.slug}`}
                className="group flex h-full flex-col rounded-card border border-border bg-card p-5 transition-colors hover:border-green"
              >
                <span className="text-[15px] font-bold text-ink">
                  {article.meta.title}
                </span>
                <span className="mt-1.5 flex-1 text-sm leading-6 text-muted">
                  {article.meta.summary}
                </span>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-green">
                  Read
                  <ArrowRightIcon
                    size={14}
                    className="transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

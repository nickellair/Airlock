import Link from "next/link";
import { ArrowRightIcon, DownloadIcon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { listArticles } from "@/lib/docs/articles";
import { DOCS_SECTIONS, docsHref } from "@/lib/docs/sections";
import { DocsNav } from "./_components/docs-nav";

export const metadata = { title: "Docs · airlock Admin" };

/**
 * The knowledge base index.
 *
 * Summaries rather than bare links, deliberately: reaching an article is three
 * clicks from anywhere (account menu, Docs, article), and the summary is what
 * makes the third one the right one rather than a guess.
 *
 * Two guides, one per app, each under its own heading and sentence. The same
 * subject can turn up in both (an order is placed in the app and worked
 * here), so the split is by where the reader's client or colleague is
 * looking, not by topic.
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
          Short guides to both halves of airlock: this admin panel, and the
          app clients order from.
        </p>

        <div className="mt-8 space-y-10">
          {DOCS_SECTIONS.map((section) => {
            const inSection = articles.filter(
              (article) => article.section === section.id,
            );
            if (inSection.length === 0) return null;
            const headingId = `docs-section-${section.id}`;

            return (
              <section key={section.id} aria-labelledby={headingId}>
                {/*
                  The download sits on the heading row because it is the
                  whole guide, not one card: every article below, in order,
                  as one PDF.
                */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 id={headingId} className="text-lg font-bold text-ink">
                    {section.title}
                  </h3>
                  <ButtonLink
                    href={`/docs/${section.id}/download`}
                    size="sm"
                    prefetch={false}
                    download
                  >
                    <DownloadIcon size={14} />
                    Download PDF
                  </ButtonLink>
                </div>
                <p className="mt-1 max-w-prose text-sm leading-6 text-muted">
                  {section.summary}
                </p>

                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {inSection.map((article) => (
                    <li key={article.slug}>
                      <Link
                        href={docsHref(article.section, article.slug)}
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
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

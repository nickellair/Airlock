import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import type { Article } from "@/lib/docs/articles";

/**
 * The contents rail: local navigation for the Docs section.
 *
 * Present on the index and on every article, marking where you are. Docs
 * are *utility* navigation, the same shelf as account and settings: high
 * reach, low frequency. That is why the way in is the account menu rather
 * than the sidebar, and why the sidebar keeps carrying only the daily work.
 *
 * Above the article on narrow screens rather than beside it, because a 65ch
 * column and a rail do not both fit.
 */
export function DocsNav({
  articles,
  current,
}: {
  articles: readonly Article[];
  /** The slug being read, or undefined on the index. */
  current?: string;
}) {
  return (
    <nav aria-label="Documentation" className="lg:w-52 lg:flex-none">
      {/*
        `px-3` matches the links below, so the heading and the items share a
        left edge. Without it the label sits 12px further left than everything
        it labels, which is exactly how the sidebar's own group headings are
        aligned against its nav items.
      */}
      <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
        Contents
      </p>

      <ul className="mt-3 space-y-0.5">
        {articles.map((article) => {
          const active = article.slug === current;

          return (
            <li key={article.slug}>
              <Link
                href={`/docs/${article.slug}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  // py-2 gives a ~36px row. The sidebar's own nav items use py-2.5;
                  // anything tighter is a small target on a phone.
                  "block rounded-control px-3 py-2 text-[13px] transition-colors",
                  active
                    ? "bg-sunken font-semibold text-ink"
                    : "text-muted hover:bg-sunken hover:text-ink",
                )}
              >
                {article.meta.title}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

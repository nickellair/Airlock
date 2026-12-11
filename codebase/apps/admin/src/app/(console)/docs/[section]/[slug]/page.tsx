import { Suspense } from "react";
import { notFound } from "next/navigation";
import { listArticles } from "@/lib/docs/articles";
import { DownloadIcon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { DOCS_SECTIONS } from "@/lib/docs/sections";
import { DocsNav } from "../../_components/docs-nav";
import { mdxComponents } from "../../_components/mdx-components";

/**
 * One article.
 *
 * `generateStaticParams` is what keeps this route prerendered, and it has to
 * be. The runtime image carries no `src/content`, so a dynamic route here
 * would try to read files that were never shipped.
 */
export async function generateStaticParams() {
  const articles = await listArticles();

  return articles.map((article) => ({
    section: article.section,
    slug: article.slug,
  }));
}

export async function generateMetadata({
  params,
}: PageProps<"/docs/[section]/[slug]">) {
  const { section, slug } = await params;
  const article = (await listArticles()).find(
    (entry) => entry.section === section && entry.slug === slug,
  );

  return { title: `${article?.meta.title ?? "Docs"} · airlock Admin` };
}

/**
 * Synchronous, with the `await params` one level down inside `<Suspense>`.
 *
 * That is the shape every other page here uses, and Next 16 asks for it by
 * name: reading params in the page body means the shell cannot render until
 * the URL resolves, so the navigation stops being instant. It warns about
 * exactly this route if the await moves back up.
 */
export default function ArticlePage({
  params,
}: PageProps<"/docs/[section]/[slug]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Article params={params} />
    </Suspense>
  );
}

async function Article({
  params,
}: {
  params: PageProps<"/docs/[section]/[slug]">["params"];
}) {
  const { section, slug } = await params;
  const articles = await listArticles();
  const article = articles.find(
    (entry) => entry.section === section && entry.slug === slug,
  );

  /*
   * An unknown slug renders the not-found page, but under a 200 rather than a
   * 404, and that cannot be fixed from this file. Three things were measured
   * against a production build before settling for it:
   *
   *  - `dynamicParams = false` is the usual way to reject an unlisted param.
   *    It fails the build here: "Route segment config dynamicParams is not
   *    compatible with nextConfig.cacheComponents". The migration guide says
   *    to delete the export and call `notFound()` instead, which is this.
   *  - Awaiting `params` above this boundary does not help either. Measured:
   *    still 200, because the console layout streams its own shell first and
   *    the status is committed with it, long before this component runs.
   *  - Making the route dynamic would allow a real 404 and is the one thing
   *    forbidden outright: the container has no `src/content` to render from.
   *
   * So the body is right and the status is wrong, for every reader of an
   * authenticated internal console that no crawler sees. Fixing it properly
   * means rejecting the slug in middleware, which would need the article list
   * hardcoded there and would cost the feature its whole point: adding an
   * article is dropping a file in a folder and nothing else.
   */
  if (!article) notFound();

  const { Content } = article;
  const guide = DOCS_SECTIONS.find((entry) => entry.id === article.section);

  return (
    <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
      <DocsNav articles={articles} current={article} />

      <article className="min-w-0 flex-1">
        {/*
          Which guide this is, above the title. Two articles can share a
          subject across the guides (orders, say), and the eyebrow is what
          tells a reader landing from a link which app it describes.
        */}
        <div className="mb-2 flex max-w-prose items-center justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
            {guide?.title}
          </p>
          {/* Ghost, beside the guide's name: it downloads the guide, not just this article. */}
          <ButtonLink
            href={`/docs/${article.section}/download`}
            variant="ghost"
            size="sm"
            prefetch={false}
            download
            aria-label={`Download the ${guide?.title ?? "guide"} as a PDF`}
          >
            <DownloadIcon size={14} />
            PDF
          </ButtonLink>
        </div>
        <h2 className="font-display text-[28px] font-bold leading-tight text-ink">
          {article.meta.title}
        </h2>
        <p className="mt-2 max-w-prose text-base leading-7 text-muted">
          {article.meta.summary}
        </p>

        {/*
          The measure lives here rather than in the element map, so one
          container governs every paragraph, list and table in the article.
          65ch is the middle of the 55 to 70 characters that long-form reading
          wants; the console's own column would run past 100.
        */}
        <div className="max-w-prose">
          <Content components={mdxComponents} />
        </div>
      </article>
    </div>
  );
}

/**
 * Holds the two columns while the slug resolves, so nothing jumps.
 *
 * `aria-busy` and the screen-reader line are not decoration: every other
 * skeleton in the app carries them (`_components/section-skeleton.tsx`), and
 * without them this one is a silent pause followed by content appearing
 * unannounced. `animate-pulse` matches those too, so a wait looks the same
 * wherever it happens.
 */
function Loading() {
  return (
    <div className="flex flex-col gap-8 lg:flex-row lg:gap-10" aria-busy="true">
      <span className="sr-only">Loading article</span>
      <div className="lg:w-52 lg:flex-none" />
      <div className="min-w-0 flex-1">
        <div className="h-8 w-64 animate-pulse rounded-control bg-sunken" />
        <div className="mt-3 h-5 w-full max-w-prose animate-pulse rounded-control bg-sunken" />
      </div>
    </div>
  );
}

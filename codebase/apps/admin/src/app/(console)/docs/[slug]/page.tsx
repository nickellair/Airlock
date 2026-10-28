import { Suspense } from "react";
import { notFound } from "next/navigation";
import { listArticles } from "@/lib/docs/articles";
import { DocsNav } from "../_components/docs-nav";
import { mdxComponents } from "../_components/mdx-components";

/**
 * One article.
 *
 * `generateStaticParams` is what keeps this route prerendered, and it has to
 * be. The runtime image carries no `src/content`, so a dynamic route here
 * would try to read files that were never shipped.
 */
export async function generateStaticParams() {
  const articles = await listArticles();

  return articles.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: PageProps<"/docs/[slug]">) {
  const { slug } = await params;
  const article = (await listArticles()).find((entry) => entry.slug === slug);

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
export default function ArticlePage({ params }: PageProps<"/docs/[slug]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Article params={params} />
    </Suspense>
  );
}

async function Article({
  params,
}: {
  params: PageProps<"/docs/[slug]">["params"];
}) {
  const { slug } = await params;
  const articles = await listArticles();
  const article = articles.find((entry) => entry.slug === slug);

  if (!article) notFound();

  const { Content } = article;

  return (
    <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
      <DocsNav articles={articles} current={article.slug} />

      <article className="min-w-0 flex-1">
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

/** Holds the two columns while the slug resolves, so nothing jumps. */
function Loading() {
  return (
    <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
      <div className="lg:w-52 lg:flex-none" />
      <div className="min-w-0 flex-1">
        <div className="h-8 w-64 rounded-control bg-sunken" />
        <div className="mt-3 h-5 w-full max-w-prose rounded-control bg-sunken" />
      </div>
    </div>
  );
}

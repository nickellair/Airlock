import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/**
 * How an article's markdown becomes this console's typography.
 *
 * There is no typography plugin here and deliberately so: `globals.css` has no
 * `@plugin` line, every element in the app is styled by hand, and a prose
 * plugin would bypass the token discipline that eslint and `check:tokens`
 * exist to enforce. So the map is explicit.
 *
 * Two numbers come from the design skills rather than from the rest of the
 * app, because the app has no reading context and its defaults are tuned for
 * chrome:
 *
 *  - **Measure.** Body copy is capped by `max-w-prose` (65ch) on the article,
 *    not here. Long-form wants 55–70 characters a line; the console's content
 *    column would otherwise run past 100.
 *  - **Size and leading.** `text-base leading-7` is 16px over 28px, the 1.75
 *    that the type scale asks for in a reading context. The app's body pairing is
 *    `text-sm` at default leading, which is right for a table cell and wrong
 *    for three paragraphs.
 *
 * Headings stay on the console's own `font-display` at `leading-tight`, so
 * Docs reads as part of the product rather than as a different one.
 */

/*
 * Three levels, each distinguished a different way, because an article with
 * four near-identical sizes reads as one flat wall.
 *
 * The article title is 28px (see the page), a section is 20px, and body is
 * 16px. A third level at 17px would be a difference nobody perceives, so a
 * sub-section borrows the console's existing eyebrow instead: small, upper
 * case and tracked. It separates by kind rather than by size, which is what
 * makes it legible next to a 20px heading above it.
 *
 * Generous space above a heading is doing as much work as the size is. An
 * isolated element reads as a new section before a single word is read.
 */
const H2 = "mt-10 font-display text-xl font-bold leading-tight text-ink";
const H3 =
  "mt-8 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted";

function Anchor({ href = "", ...props }: ComponentProps<"a">) {
  // A link into the console should not reload the console.
  const internal = href.startsWith("/");
  const className =
    "font-medium text-green underline underline-offset-2 hover:text-green-2";

  if (internal) {
    return (
      <Link href={href as Parameters<typeof Link>[0]["href"]} className={className}>
        {props.children}
      </Link>
    );
  }

  return (
    <a
      {...props}
      href={href}
      className={className}
      rel="noreferrer"
      target="_blank"
    />
  );
}

export const mdxComponents = {
  /*
   * Markdown levels are shifted down one on the way out, and that is about
   * the document outline rather than the look.
   *
   * The page already has an `h1` (the top bar) and an `h2` (the article
   * title). Rendering `##` as an `h2` would make every section a sibling of
   * the title it belongs under, which is what a screen reader reads out: a
   * flat list of eight headings with no article above them. Shifting by one
   * gives h1 Docs, h2 the article, h3 its sections, h4 below that.
   *
   * The classes stay put, so nothing moves on screen.
   */
  h1: (props: { children?: ReactNode }) => <h3 className={H2}>{props.children}</h3>,
  h2: (props: { children?: ReactNode }) => <h3 className={H2}>{props.children}</h3>,
  h3: (props: { children?: ReactNode }) => <h4 className={H3}>{props.children}</h4>,

  p: (props: { children?: ReactNode }) => (
    <p className="mt-4 text-base leading-7 text-ink">{props.children}</p>
  ),

  ul: (props: { children?: ReactNode }) => (
    <ul className="mt-4 list-disc space-y-2 pl-5 text-base leading-7 text-ink marker:text-icon-muted">
      {props.children}
    </ul>
  ),
  ol: (props: { children?: ReactNode }) => (
    <ol className="mt-4 list-decimal space-y-2 pl-5 text-base leading-7 text-ink marker:text-icon-muted">
      {props.children}
    </ol>
  ),
  li: (props: { children?: ReactNode }) => <li>{props.children}</li>,

  strong: (props: { children?: ReactNode }) => (
    <strong className="font-semibold text-ink">{props.children}</strong>
  ),

  /** A term or a literal value, not a code sample. */
  code: (props: { children?: ReactNode }) => (
    <code className="rounded-icon-sm bg-sunken px-1.5 py-0.5 text-[0.9em] text-ink">
      {props.children}
    </code>
  ),

  /** The aside pattern the account page already uses for a standing note. */
  blockquote: (props: { children?: ReactNode }) => (
    <blockquote className="mt-5 rounded-control border-l-2 border-gold bg-sunken px-4 py-3 text-sm leading-6 text-muted">
      {props.children}
    </blockquote>
  ),

  hr: () => <hr className="mt-8 border-border" />,

  table: (props: { children?: ReactNode }) => (
    <div className="mt-5 overflow-x-auto rounded-card border border-border">
      <table className="w-full border-collapse text-left text-sm">
        {props.children}
      </table>
    </div>
  ),
  thead: (props: { children?: ReactNode }) => (
    <thead className="bg-table-head text-[11px] uppercase tracking-wide text-muted">
      {props.children}
    </thead>
  ),
  th: (props: { children?: ReactNode }) => (
    <th className="px-4 py-2.5 font-semibold">{props.children}</th>
  ),
  td: (props: { children?: ReactNode }) => (
    <td className="border-t border-border px-4 py-2.5 align-top text-ink">
      {props.children}
    </td>
  ),

  a: Anchor,
};

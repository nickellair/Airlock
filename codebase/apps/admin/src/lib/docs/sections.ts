/**
 * The two halves of the knowledge base: one guide per app.
 *
 * Each section is a folder under `src/content/docs`, named by its id, and an
 * article belongs to the section whose folder it sits in. Adding an article is
 * still dropping an `.mdx` file in a folder; adding a section is adding a
 * folder and a row here, because a section needs a title and a sentence the
 * folder name cannot supply.
 *
 * Plain data with no `server-only`, so the tests and the contents rail can
 * read it as well as the loader.
 */
export const DOCS_SECTIONS = [
  {
    id: "admin",
    title: "Admin panel guide",
    summary:
      "The parts of this panel, for anyone who uses it, not just the people who set it up.",
  },
  {
    id: "mobile",
    title: "Mobile app guide",
    summary:
      "What a client sees and does in the airlock app, so you can walk them through it.",
  },
] as const;

export type DocsSectionId = (typeof DOCS_SECTIONS)[number]["id"];

export type DocsSection = (typeof DOCS_SECTIONS)[number];

export function isDocsSectionId(value: string): value is DocsSectionId {
  return DOCS_SECTIONS.some((section) => section.id === value);
}

export function docsHref(section: DocsSectionId, slug: string): string {
  return `/docs/${section}/${slug}`;
}

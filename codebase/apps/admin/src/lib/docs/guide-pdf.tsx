import fs from "node:fs";
import path from "node:path";
import {
  Children,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  Document,
  Font,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import type { PdfTokens } from "./pdf-tokens";

/**
 * One guide as a PDF: a cover listing its articles, then each article from a
 * fresh page.
 *
 * The articles are the same compiled MDX the Docs pages render. Only the
 * element map differs: here `p` becomes a react-pdf `Text` rather than an
 * HTML paragraph, so a guide cannot say one thing on screen and another on
 * paper. Every element an article uses has to appear in `pdfComponents`;
 * articles.test.ts renders every guide, so an unmapped one fails there.
 *
 * Not `server-only` and not cached, so the test can call it. The caching
 * that keeps it out of the runtime container is in guide-pdf-cache.ts.
 */

export interface PdfArticle {
  meta: { title: string; summary: string };
  Content: (props: { components?: Record<string, unknown> }) => ReactNode;
}

export interface PdfGuide {
  title: string;
  summary: string;
}

/**
 * The admin's own two typefaces, from the @fontsource packages, because
 * next/font downloads its copies into the build where nothing else can reach
 * them. Searched for upwards from the working directory: the workspace
 * hoists packages to its root, and an app-local install would be nearer.
 */
function fontFile(pkg: string, file: string): string {
  let dir = process.cwd();

  for (;;) {
    const candidate = path.join(dir, "node_modules", "@fontsource", pkg, "files", file);
    if (fs.existsSync(candidate)) return candidate;

    const parent = path.dirname(dir);
    if (parent === dir) throw new Error(`Cannot find @fontsource/${pkg}/files/${file}`);
    dir = parent;
  }
}

let fontsRegistered = false;

function registerFonts(): void {
  if (fontsRegistered) return;

  Font.register({
    family: "Inter",
    fonts: [
      { src: fontFile("inter", "inter-latin-400-normal.woff"), fontWeight: 400 },
      { src: fontFile("inter", "inter-latin-600-normal.woff"), fontWeight: 600 },
      { src: fontFile("inter", "inter-latin-700-normal.woff"), fontWeight: 700 },
    ],
  });
  Font.register({
    family: "Playfair Display",
    fonts: [
      {
        src: fontFile("playfair-display", "playfair-display-latin-600-normal.woff"),
        fontWeight: 600,
      },
      {
        src: fontFile("playfair-display", "playfair-display-latin-700-normal.woff"),
        fontWeight: 700,
      },
    ],
  });
  // Whole words only. The default splits words with hyphens mid-line, which
  // reads as a typo in a product name or an SO number.
  Font.registerHyphenationCallback((word) => [word]);

  fontsRegistered = true;
}

/**
 * MDX keeps a source line break inside a paragraph as "\n". HTML folds it
 * into a space; react-pdf prints it as a line break, so it is folded here.
 */
function inline(children: ReactNode): ReactNode {
  return Children.map(children, (child) =>
    typeof child === "string" ? child.replace(/\s*\n\s*/g, " ") : child,
  );
}

/**
 * Between blocks MDX leaves bare "\n" strings, and react-pdf rejects text
 * outside a `Text`. Containers keep only their real children.
 */
function blocks(children: ReactNode): ReactElement[] {
  return Children.toArray(children).filter(isValidElement);
}

/*
 * Body text sets no lineHeight, on purpose. Inter's own line box is
 * already comfortable to read at 10pt.
 * Every way of setting it misbehaved in react-pdf 4.9: on the Page it
 * dropped the absolutely positioned footer, on a wrapping View it applied
 * twice, and on a Text whose children are an array (every MDX paragraph) it
 * compounded. Headings and summaries, which are plain strings, keep theirs.
 */

function pdfComponents(tokens: PdfTokens) {
  const s = StyleSheet.create({
    h2: {
      fontFamily: "Playfair Display",
      fontWeight: 700,
      fontSize: 15,
      color: tokens.ink,
      marginTop: 20,
      marginBottom: 2,
    },
    h3: {
      fontWeight: 600,
      fontSize: 8,
      letterSpacing: 1.4,
      textTransform: "uppercase",
      color: tokens.muted,
      marginTop: 14,
    },
    p: { marginTop: 8 },
    list: { marginTop: 8 },
    item: { flexDirection: "row", marginTop: 3 },
    marker: { width: 16, color: tokens.muted },
    itemText: { flex: 1 },
    strong: { fontWeight: 600 },
    code: { fontWeight: 600, color: tokens.green },
    link: { color: tokens.green },
    quote: {
      marginTop: 12,
      paddingVertical: 4,
      paddingHorizontal: 12,
      borderLeftWidth: 3,
      borderLeftColor: tokens.gold,
      backgroundColor: tokens.sunken,
    },
    table: {
      marginTop: 12,
      borderWidth: 1,
      borderColor: tokens.border,
      borderRadius: 4,
      fontSize: 9,
    },
    row: {
      flexDirection: "row",
      borderBottomWidth: 1,
      borderBottomColor: tokens.border,
    },
    lastRow: { flexDirection: "row" },
    headRow: { backgroundColor: tokens.tableHead },
    cell: { flex: 1, paddingVertical: 5, paddingHorizontal: 7 },
    headCell: {
      fontWeight: 600,
      fontSize: 7.5,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: tokens.muted,
    },
    rule: { marginVertical: 14, height: 1, backgroundColor: tokens.border },
  });

  type Props = { children?: ReactNode };

  /** A row knows whether it is in the head and whether it is the last. */
  type RowProps = Props & { head?: boolean; last?: boolean };

  const rows = (children: ReactNode, head: boolean, lastGroup: boolean) => {
    const list = blocks(children);
    return list.map((row, i) =>
      cloneElement(row as ReactElement<RowProps>, {
        head,
        last: lastGroup && i === list.length - 1,
      }),
    );
  };

  return {
    wrapper: ({ children }: Props) => <View>{blocks(children)}</View>,

    // The same one-level shift as the screen's element map: `##` is a
    // section of the article, below the article title.
    h1: ({ children }: Props) => <Text style={s.h2}>{inline(children)}</Text>,
    h2: ({ children }: Props) => (
      <Text style={s.h2} minPresenceAhead={40}>
        {inline(children)}
      </Text>
    ),
    h3: ({ children }: Props) => (
      <Text style={s.h3} minPresenceAhead={30}>
        {inline(children)}
      </Text>
    ),
    p: ({ children }: Props) => <Text style={s.p}>{inline(children)}</Text>,
    strong: ({ children }: Props) => <Text style={s.strong}>{inline(children)}</Text>,
    // No italic face is registered, so emphasis is carried by weight.
    em: ({ children }: Props) => <Text style={s.strong}>{inline(children)}</Text>,
    code: ({ children }: Props) => <Text style={s.code}>{inline(children)}</Text>,
    // Links stay visible as links but are not followed: most point inside
    // the admin panel, which a PDF on someone's desktop cannot reach.
    a: ({ children }: Props) => <Text style={s.link}>{inline(children)}</Text>,
    br: () => <Text>{"\n"}</Text>,
    hr: () => <View style={s.rule} />,

    ul: ({ children }: Props) => (
      <View style={s.list}>
        {blocks(children).map((item) =>
          cloneElement(item as ReactElement<{ marker?: string }>, { marker: "•" }),
        )}
      </View>
    ),
    ol: ({ children }: Props) => (
      <View style={s.list}>
        {blocks(children).map((item, i) =>
          cloneElement(item as ReactElement<{ marker?: string }>, {
            marker: `${i + 1}.`,
          }),
        )}
      </View>
    ),
    li: ({ children, marker }: Props & { marker?: string }) => (
      <View style={s.item} wrap={false}>
        <Text style={s.marker}>{marker ?? "•"}</Text>
        <Text style={s.itemText}>{inline(children)}</Text>
      </View>
    ),

    blockquote: ({ children }: Props) => (
      <View style={s.quote} wrap={false}>
        {blocks(children)}
      </View>
    ),

    table: ({ children }: Props) => {
      const groups = blocks(children);
      return (
        <View style={s.table}>
          {groups.map((group, i) =>
            cloneElement(group as ReactElement<{ last?: boolean }>, {
              last: i === groups.length - 1,
            }),
          )}
        </View>
      );
    },
    thead: ({ children }: Props) => <View>{rows(children, true, false)}</View>,
    tbody: ({ children, last }: Props & { last?: boolean }) => (
      <View>{rows(children, false, last ?? true)}</View>
    ),
    tr: ({ children, head, last }: RowProps) => (
      <View
        style={[last ? s.lastRow : s.row, ...(head ? [s.headRow] : [])]}
        wrap={false}
      >
        {blocks(children)}
      </View>
    ),
    th: ({ children }: Props) => (
      <View style={s.cell}>
        <Text style={s.headCell}>{inline(children)}</Text>
      </View>
    ),
    td: ({ children }: Props) => (
      <View style={s.cell}>
        <Text>{inline(children)}</Text>
      </View>
    ),
  };
}

export async function renderGuidePdf({
  guide,
  articles,
  tokens,
}: {
  guide: PdfGuide;
  articles: readonly PdfArticle[];
  tokens: PdfTokens;
}): Promise<Buffer> {
  registerFonts();

  const components = pdfComponents(tokens);
  const s = StyleSheet.create({
    page: {
      fontFamily: "Inter",
      fontSize: 10,
      color: tokens.ink,
      paddingTop: 56,
      paddingBottom: 64,
      paddingHorizontal: 60,
    },
    brand: {
      fontWeight: 600,
      fontSize: 8,
      letterSpacing: 1.6,
      textTransform: "uppercase",
      color: tokens.gold,
    },
    coverTitle: {
      fontFamily: "Playfair Display",
      fontWeight: 700,
      fontSize: 30,
      lineHeight: 1.2,
      color: tokens.green,
      marginTop: 10,
    },
    coverSummary: {
      fontSize: 12,
      lineHeight: 1.45,
      color: tokens.muted,
      marginTop: 10,
    },
    contents: {
      marginTop: 40,
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: tokens.border,
    },
    contentsHead: {
      fontWeight: 600,
      fontSize: 8,
      letterSpacing: 1.4,
      textTransform: "uppercase",
      color: tokens.muted,
    },
    entry: { flexDirection: "row", marginTop: 12 },
    entryNumber: { width: 24, fontWeight: 600, color: tokens.gold },
    entryText: { flex: 1 },
    entryTitle: { fontWeight: 600 },
    entrySummary: { color: tokens.muted, marginTop: 1 },
    eyebrow: {
      fontWeight: 600,
      fontSize: 8,
      letterSpacing: 1.4,
      textTransform: "uppercase",
      color: tokens.muted,
    },
    title: {
      fontFamily: "Playfair Display",
      fontWeight: 700,
      fontSize: 22,
      lineHeight: 1.25,
      color: tokens.ink,
      marginTop: 6,
    },
    summary: {
      fontSize: 11,
      lineHeight: 1.45,
      color: tokens.muted,
      marginTop: 6,
      marginBottom: 4,
    },
    footer: {
      position: "absolute",
      bottom: 32,
      left: 60,
      right: 60,
      flexDirection: "row",
      justifyContent: "space-between",
      fontSize: 8,
      color: tokens.muted,
    },
  });

  /** Repeated on every page that a long article spills onto. */
  const footer = () => (
    <View style={s.footer} fixed>
      <Text>airlock · {guide.title}</Text>
      <Text
        render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
      />
    </View>
  );

  return renderToBuffer(
    <Document
      title={`airlock · ${guide.title}`}
      author="Acme Foods"
      language="en"
    >
      <Page size="A4" style={s.page}>
        {footer()}
        <Text style={s.brand}>airlock</Text>
        <Text style={s.coverTitle}>{guide.title}</Text>
        <Text style={s.coverSummary}>{guide.summary}</Text>

        <View style={s.contents}>
          <Text style={s.contentsHead}>In this guide</Text>
          {articles.map((article, i) => (
            <View key={article.meta.title} style={s.entry} wrap={false}>
              <Text style={s.entryNumber}>{i + 1}</Text>
              <View style={s.entryText}>
                <Text style={s.entryTitle}>{article.meta.title}</Text>
                <Text style={s.entrySummary}>{article.meta.summary}</Text>
              </View>
            </View>
          ))}
        </View>
      </Page>

      {articles.map(({ meta, Content }) => (
        <Page key={meta.title} size="A4" style={s.page}>
          {footer()}
          <Text style={s.eyebrow}>{guide.title}</Text>
          <Text style={s.title}>{meta.title}</Text>
          <Text style={s.summary}>{meta.summary}</Text>
          <Content components={components} />
        </Page>
      ))}
    </Document>,
  );
}

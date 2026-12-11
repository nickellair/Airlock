/**
 * The colours a guide PDF is printed in, read from globals.css.
 *
 * globals.css is the only file allowed to hold a colour value, and a PDF
 * cannot read CSS variables, so the values are looked up there by name at
 * build time instead of being copied into this file. Only the Light theme
 * counts: paper is light, whatever theme the reader has picked on screen.
 */

/** The tokens the PDF uses, by their globals.css name. */
const NAMES = {
  green: "--acme-green",
  gold: "--acme-gold",
  ink: "--text-default",
  muted: "--text-muted",
  border: "--border-default",
  sunken: "--surface-sunken",
  tableHead: "--surface-table-head",
} as const;

export type PdfTokens = Record<keyof typeof NAMES, string>;

/**
 * Everything before the first non-light theme block: the palette and the
 * Light semantic layer. Later blocks redefine the same names for other
 * themes, which is exactly what must not be picked up here.
 */
function lightDeclarations(css: string): Map<string, string> {
  const end = css.indexOf('[data-theme="semi-dark"]');
  const light = (end === -1 ? css : css.slice(0, end)).replace(
    /\/\*[\s\S]*?\*\//g,
    "",
  );
  const declarations = new Map<string, string>();

  for (const [, name, value] of light.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    if (name && value) declarations.set(name, value.trim());
  }

  return declarations;
}

export function readPdfTokens(css: string): PdfTokens {
  const declarations = lightDeclarations(css);

  const resolve = (name: string, seen: Set<string> = new Set()): string => {
    const value = declarations.get(name);
    if (value === undefined) throw new Error(`globals.css has no ${name}`);
    if (seen.has(name)) throw new Error(`globals.css: ${name} refers to itself`);

    const reference = /^var\((--[\w-]+)\)$/.exec(value)?.[1];
    return reference ? resolve(reference, new Set([...seen, name])) : value;
  };

  return Object.fromEntries(
    Object.entries(NAMES).map(([key, name]) => [key, resolve(name)]),
  ) as PdfTokens;
}

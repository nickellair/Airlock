import { THEMES, type Theme } from "@app/contracts";

/**
 * The three admin themes: Light, Semi-dark and Dark
 * (wiki/product/04-admin-panel §8 and 06-look-and-feel).
 *
 * All three exist in the token layer in globals.css. A component never asks
 * which theme it is in; it reads semantic tokens, and the theme redefines
 * them. The top bar is the only surface the three genuinely disagree about,
 * so it has tokens of its own.
 *
 * **Why a script and not `cookies()`.** Under `cacheComponents`, reading a
 * cookie in the root layout makes every route request-time and costs the
 * prerendered shell on all of them — the thing the Suspense boundaries
 * everywhere else exist to protect. So the theme is applied by a blocking
 * inline script in `<head>` instead: it runs before first paint, so there is
 * no flash, and it leaves the HTML itself static and cacheable.
 *
 * The cookie is deliberately not HttpOnly, because this script has to read
 * it. That is safe in a way the session cookie is not: the worst a hostile
 * script could do with it is change somebody's colours.
 *
 * The authoritative copy lives on the staff row, so the theme follows a
 * person to another machine. The cookie is a cache of it, written by the
 * same action, and corrected on the next sign-in.
 */
export { THEMES };
export type ThemeName = Theme;

export const THEME_COOKIE = "acme-theme";

export const DEFAULT_THEME: ThemeName = "light";

/** What each option is called on screen. The spec's own words. */
export const THEME_LABELS: Record<ThemeName, string> = {
  light: "Light",
  "semi-dark": "Semi-dark",
  dark: "Dark",
};

export const THEME_HINTS: Record<ThemeName, string> = {
  light: "Warm grey background, white cards, green sidebar.",
  "semi-dark": "Green sidebar and top bar, light content area.",
  dark: "Deep green and near-black surfaces, cream text.",
};

/**
 * The script that applies the theme before the page paints.
 *
 * Kept small and total: any failure leaves the `data-theme` the server
 * rendered, which is Light. A try/catch because `document.cookie` throws in
 * a few locked-down contexts, and a colour scheme is not worth a blank page.
 */
export const THEME_SCRIPT = `
try {
  var allowed = ${JSON.stringify(THEMES)};
  var found = document.cookie.match(/(?:^|; )${THEME_COOKIE}=([^;]*)/);
  var theme = found && decodeURIComponent(found[1]);
  if (allowed.indexOf(theme) !== -1) {
    document.documentElement.dataset.theme = theme;
  }
} catch (e) {}
`.trim();

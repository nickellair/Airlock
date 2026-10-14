/**
 * The admin panel is specified with three themes (wiki/product/04-admin-panel
 * §8 and 06-look-and-feel): Light, Semi-dark and Dark, switchable from the top
 * bar or My account and remembered per person.
 *
 * Only Light is built. The token layer in globals.css is already structured for
 * all three, so adding one means filling in a `[data-theme="..."]` block there.
 *
 * When the second theme lands, this is the whole change surface:
 *   - read THEME_COOKIE here instead of returning a constant
 *   - make the function async and await cookies() in app/layout.tsx
 * Be aware that reading cookies in the root layout opts every route out of
 * prerendering under `cacheComponents`, so expect a build insight when it
 * happens. That is a deliberate trade, not a mistake.
 */
export const THEMES = ["light", "semi-dark", "dark"] as const;
export type ThemeName = (typeof THEMES)[number];

export const THEME_COOKIE = "acme-theme";

export function resolveTheme(): ThemeName {
  return "light";
}

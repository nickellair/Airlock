"use client";

import { useActionState } from "react";
import { Card } from "@/components/ui/card";
import { FormStatus } from "@/components/ui/form-status";
import { cn } from "@/lib/utils/cn";
import { IDLE } from "@/lib/forms";
import {
  DEFAULT_THEME,
  THEMES,
  THEME_HINTS,
  THEME_LABELS,
  THEME_COOKIE,
  type ThemeName,
} from "@/lib/theme";
import { setThemeAction } from "../actions";

/**
 * Light · Dark · Semi-dark, as the spec lists them.
 *
 * The current theme is read from the cookie in the browser rather than
 * passed in from the server, for the same reason the theme is applied by a
 * script: a server read would make this route request-time and cost it the
 * prerendered shell. The cookie is the same one that script reads.
 *
 * Submitting writes it to the staff row as well, so the choice follows the
 * person to another machine. The swatch changes immediately — before the
 * action returns — because the whole point of a theme picker is seeing the
 * theme.
 */
export function ThemePicker() {
  const [state, action, pending] = useActionState(setThemeAction, IDLE);
  const current = currentTheme();

  return (
    <Card title="Theme" padded>
      <form action={action} className="space-y-2">
        {THEMES.map((theme) => (
          <label
            key={theme}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-control border p-3 transition-colors",
              theme === current
                ? "border-gold bg-tint-gold/40"
                : "border-border hover:border-border-strong",
            )}
          >
            <input
              type="radio"
              name="theme"
              value={theme}
              defaultChecked={theme === current}
              disabled={pending}
              onChange={(event) => {
                // Apply it now; the form then persists it.
                document.documentElement.dataset.theme = theme;
                event.currentTarget.form?.requestSubmit();
              }}
              className="mt-0.5 accent-[var(--acme-green)]"
            />
            <span className="min-w-0">
              <span className="block text-[13.5px] font-semibold text-ink">
                {THEME_LABELS[theme]}
              </span>
              <span className="block text-xs text-muted">
                {THEME_HINTS[theme]}
              </span>
            </span>
          </label>
        ))}

        <FormStatus state={state} />
      </form>
    </Card>
  );
}

/** Whatever the pre-paint script settled on, or the default. */
function currentTheme(): ThemeName {
  if (typeof document === "undefined") return DEFAULT_THEME;

  const found = document.cookie.match(
    new RegExp(`(?:^|; )${THEME_COOKIE}=([^;]*)`),
  );
  const theme = found ? decodeURIComponent(found[1]!) : "";

  return (THEMES as readonly string[]).includes(theme)
    ? (theme as ThemeName)
    : DEFAULT_THEME;
}

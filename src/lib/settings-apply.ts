/**
 * Turning preferences into the document's own attributes.
 *
 * The theme, accent and writing preferences are all painted by setting
 * data-attributes on `<html>`; the CSS layers in `globals.css` key off
 * them. Keeping the application in one pure module means the inline
 * no-flash script, the runtime and the tests all agree on what a
 * preference means — including resolving `system` against the OS.
 */

import type {
  AccentPreference,
  SettingsState,
  ThemePreference,
} from "./settings-store";

/** The resolved paint, once `system` has consulted the OS. */
export type ResolvedTheme = "light" | "dark";

/**
 * `system` follows the OS; anything else is taken literally. Kept pure
 * so the harness can exercise it without a browser.
 */
export function resolveTheme(
  theme: ThemePreference,
  prefersDark: boolean,
): ResolvedTheme {
  if (theme === "system") return prefersDark ? "dark" : "light";
  return theme;
}

/** The attribute values one preference slice paints onto `<html>`. */
export interface AppliedSettings {
  theme: ResolvedTheme;
  accent: AccentPreference;
  writingFont: string | null;
  writingSize: string | null;
}

/** Pure: which attributes a settings slice should produce. */
export function settingsToAttributes(
  settings: Pick<SettingsState, "theme" | "accent" | "editor">,
  prefersDark: boolean,
): AppliedSettings {
  return {
    theme: resolveTheme(settings.theme, prefersDark),
    accent: settings.accent,
    // `default` removes the attribute so the responsive CSS rules apply.
    writingFont:
      settings.editor.writingFont === "default"
        ? null
        : settings.editor.writingFont,
    writingSize:
      settings.editor.writingSize === "default"
        ? null
        : settings.editor.writingSize,
  };
}

/** Writes the attributes; `null` removes them so defaults can breathe. */
export function applyAttributes(
  target: HTMLElement,
  attributes: AppliedSettings,
): void {
  target.dataset.theme = attributes.theme;
  target.dataset.accent = attributes.accent;
  if (attributes.writingFont === null) delete target.dataset.writingFont;
  else target.dataset.writingFont = attributes.writingFont;
  if (attributes.writingSize === null) delete target.dataset.writingSize;
  else target.dataset.writingSize = attributes.writingSize;
}

/** Reads the OS preference once and on every change. */
export function subscribeSystemTheme(
  onChange: (prefersDark: boolean) => void,
): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const query = window.matchMedia("(prefers-color-scheme: dark)");
  const handle = () => onChange(query.matches);
  query.addEventListener("change", handle);
  handle();
  return () => query.removeEventListener("change", handle);
}

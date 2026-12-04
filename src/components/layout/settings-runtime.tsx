"use client";

import { useEffect } from "react";
import { useSettingsStore } from "../../lib/settings-store";
import {
  applyAttributes,
  settingsToAttributes,
  subscribeSystemTheme,
} from "../../lib/settings-apply";

/**
 * Keeps `<html>`'s data-attributes in step with the settings store.
 *
 * The inline script in the root layout paints the theme before first
 * paint; this runtime takes over after hydration, re-applies on every
 * preference change, and follows the OS while the theme is "system".
 */
export function SettingsRuntime() {
  const theme = useSettingsStore((state) => state.theme);
  const accent = useSettingsStore((state) => state.accent);
  const editor = useSettingsStore((state) => state.editor);

  useEffect(() => {
    void useSettingsStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    let prefersDark = false;
    const unsubscribe = subscribeSystemTheme((next) => {
      prefersDark = next;
      if (theme !== "system") return;
      applyAttributes(
        document.documentElement,
        settingsToAttributes({ theme, accent, editor }, next),
      );
    });

    // Apply once with the current OS reading (subscribeSystemTheme has
    // already delivered it synchronously when matchMedia exists).
    if (typeof window !== "undefined" && window.matchMedia) {
      prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    applyAttributes(
      document.documentElement,
      settingsToAttributes({ theme, accent, editor }, prefersDark),
    );

    return unsubscribe;
  }, [theme, accent, editor]);

  return null;
}

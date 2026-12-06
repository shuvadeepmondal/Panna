/**
 * User preferences for the Settings screen.
 *
 * Everything here is a preference about *how Panna looks and behaves on
 * this device* — never content and never credentials. The store persists
 * to `localStorage` (not the database) so preferences survive a content
 * erase, and rehydrates after mount so the server and the first client
 * render agree: the inline script in the root layout paints the theme
 * before first paint, and this store takes over the moment it loads.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ThemePreference = "light" | "dark" | "system";
export type AccentPreference = "peach" | "lavender" | "mint" | "butter";
export type WritingFont = "default" | "mono";
export type WritingSize = "default" | "compact" | "large";

export interface EditorPreferences {
  /** `default` keeps Panna's sans; `mono` switches the canvas to Geist Mono. */
  writingFont: WritingFont;
  /** `default` keeps the responsive 17→18px rhythm. */
  writingSize: WritingSize;
  spellCheck: boolean;
}

export interface NotificationPreferences {
  /** The brief "Back online" pill when the connection returns. */
  backOnline: boolean;
  /** A system notification when a sync attempt fails. Opt-in only. */
  syncFailures: boolean;
}

export interface SettingsState {
  /** The name the home greeting uses. Empty means a plain greeting. */
  name: string;
  theme: ThemePreference;
  accent: AccentPreference;
  editor: EditorPreferences;
  notifications: NotificationPreferences;
  setName: (name: string) => void;
  setTheme: (theme: ThemePreference) => void;
  setAccent: (accent: AccentPreference) => void;
  setEditor: (patch: Partial<EditorPreferences>) => void;
  setNotifications: (patch: Partial<NotificationPreferences>) => void;
}

export const DEFAULT_SETTINGS: Pick<
  SettingsState,
  "name" | "theme" | "accent" | "editor" | "notifications"
> = {
  name: "",
  theme: "system",
  accent: "peach",
  editor: {
    writingFont: "default",
    writingSize: "default",
    spellCheck: true,
  },
  notifications: {
    backOnline: true,
    syncFailures: false,
  },
};

export const SETTINGS_STORAGE_KEY = "panna:settings:v1";

/**
 * Hydration starts as `false`: the server render and the first client
 * render both show the defaults, then the persisted values arrive after
 * mount (the inline root script has already painted the theme by then,
 * so there is no flash and no mismatch).
 */
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,

      setName: (name) => set({ name }),
      setTheme: (theme) => set({ theme }),
      setAccent: (accent) => set({ accent }),
      setEditor: (patch) =>
        set((state) => ({ editor: { ...state.editor, ...patch } })),
      setNotifications: (patch) =>
        set((state) => ({
          notifications: { ...state.notifications, ...patch },
        })),
    }),
    {
      name: SETTINGS_STORAGE_KEY,
      skipHydration: true,
      partialize: (state) => ({
        name: state.name,
        theme: state.theme,
        accent: state.accent,
        editor: state.editor,
        notifications: state.notifications,
      }),
    },
  ),
);

/**
 * The raw persisted slice, read the same way the inline no-flash script
 * reads it — so tests and runtime share one shape.
 */
export function readPersistedSettings(
  read: (key: string) => string | null,
): Partial<
  Pick<
    SettingsState,
    "name" | "theme" | "accent" | "editor" | "notifications"
  >
> {
  try {
    const raw = read(SETTINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    const state =
      parsed !== null &&
      typeof parsed === "object" &&
      "state" in parsed &&
      (parsed as { state: unknown }).state !== null &&
      typeof (parsed as { state: unknown }).state === "object"
        ? (parsed as { state: Record<string, unknown> }).state
        : (parsed as Record<string, unknown>);

    const slice: Partial<
      Pick<
        SettingsState,
        "name" | "theme" | "accent" | "editor" | "notifications"
      >
    > = {};
    if (typeof state.name === "string") {
      slice.name = state.name;
    }
    if (state.theme === "light" || state.theme === "dark" || state.theme === "system") {
      slice.theme = state.theme;
    }
    if (
      state.accent === "peach" ||
      state.accent === "lavender" ||
      state.accent === "mint" ||
      state.accent === "butter"
    ) {
      slice.accent = state.accent;
    }
    if (state.editor !== null && typeof state.editor === "object") {
      const editor = state.editor as Record<string, unknown>;
      const merged = { ...DEFAULT_SETTINGS.editor };
      if (editor.writingFont === "default" || editor.writingFont === "mono") {
        merged.writingFont = editor.writingFont;
      }
      if (
        editor.writingSize === "default" ||
        editor.writingSize === "compact" ||
        editor.writingSize === "large"
      ) {
        merged.writingSize = editor.writingSize;
      }
      if (typeof editor.spellCheck === "boolean") {
        merged.spellCheck = editor.spellCheck;
      }
      slice.editor = merged;
    }
    if (
      state.notifications !== null &&
      typeof state.notifications === "object"
    ) {
      const notifications = state.notifications as Record<string, unknown>;
      const merged = { ...DEFAULT_SETTINGS.notifications };
      if (typeof notifications.backOnline === "boolean") {
        merged.backOnline = notifications.backOnline;
      }
      if (typeof notifications.syncFailures === "boolean") {
        merged.syncFailures = notifications.syncFailures;
      }
      slice.notifications = merged;
    }
    return slice;
  } catch {
    return {};
  }
}

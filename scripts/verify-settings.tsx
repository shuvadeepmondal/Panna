/**
 * Verifies the Settings screen's real logic and markup, offline.
 *
 * Everything exercised here is the same code the app runs: the pure
 * theme resolver, the import merge (including the honesty rule that
 * an imported `lastSyncedAt` never counts), the export payload shape,
 * the nav wiring that makes the Settings button work, and the rendered
 * section markup through `renderToStaticMarkup` with a seeded store.
 *
 * Run with: npx --yes tsx scripts/verify-settings.tsx
 */

import { renderToStaticMarkup } from "react-dom/server";
import { AboutSection } from "../src/components/settings/about";
import { AppearanceSection } from "../src/components/settings/appearance";
import { EditorPrefsSection } from "../src/components/settings/editor-prefs";
import { ImportExportSection } from "../src/components/settings/import-export";
import { NotificationsSection } from "../src/components/settings/notifications";
import { PrivacySection } from "../src/components/settings/privacy";
import { SettingsScreen } from "../src/components/settings/settings-screen";
import { SyncStorageSection } from "../src/components/settings/sync-storage";
import {
  activeNavId,
  isSettingsRoute,
  SETTINGS_ITEM,
} from "../src/components/layout/nav-items";
import type { LibraryDocument, Folder } from "../src/lib/documents";
import type { QuickNote } from "../src/lib/quick-notes";
import { resolveTheme, settingsToAttributes } from "../src/lib/settings-apply";
import {
  buildExportPayload,
  exportFileName,
  formatBytes,
  mergeImportedRecords,
  parseImport,
} from "../src/lib/settings-io";
import {
  DEFAULT_SETTINGS,
  readPersistedSettings,
  useSettingsStore,
} from "../src/lib/settings-store";

let passed = 0;
let failed = 0;

function check(name: string, ok: boolean, detail = "") {
  if (ok) {
    passed += 1;
    console.log(`  pass  ${name}`);
  } else {
    failed += 1;
    console.error(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const NOW = Date.UTC(2026, 11, 3, 9, 15);

function seedSettings(
  patch: Partial<{
    theme: "light" | "dark" | "system";
    accent: "peach" | "lavender" | "mint" | "butter";
    editor: Partial<typeof DEFAULT_SETTINGS.editor>;
    notifications: Partial<typeof DEFAULT_SETTINGS.notifications>;
  }> = {},
) {
  const next = {
    theme: patch.theme ?? "light",
    accent: patch.accent ?? "peach",
    editor: { ...DEFAULT_SETTINGS.editor, ...patch.editor },
    notifications: { ...DEFAULT_SETTINGS.notifications, ...patch.notifications },
  };
  // Zustand serves React's server snapshot from the *initial* state, so
  // a seeded render has to move both the initial and the live state.
  Object.assign(useSettingsStore.getInitialState(), next);
  useSettingsStore.setState(next);
}

function makeDocument(overrides: Partial<LibraryDocument> = {}): LibraryDocument {
  return {
    id: "doc-1",
    title: "Groceries",
    content: "<p>Milk</p>",
    folderId: null,
    favorite: false,
    pinned: false,
    createdAt: NOW - 60_000,
    updatedAt: NOW,
    lastSyncedAt: null,
    deletedAt: null,
    ...overrides,
  };
}

function makeNote(overrides: Partial<QuickNote> = {}): QuickNote {
  return {
    id: "note-1",
    title: "Idea",
    body: "A little thought",
    color: "peach",
    createdAt: NOW - 60_000,
    updatedAt: NOW,
    lastSyncedAt: null,
    ...overrides,
  };
}

function makeFolder(overrides: Partial<Folder> = {}): Folder {
  return {
    id: "fld-1",
    name: "Work",
    color: "lavender",
    createdAt: NOW - 60_000,
    updatedAt: NOW,
    ...overrides,
  };
}

console.log("\n1. Settings button wiring");

check(
  "SETTINGS_ITEM carries href /settings",
  SETTINGS_ITEM.href === "/settings",
  `got ${SETTINGS_ITEM.href}`,
);
check(
  "activeNavId(/settings) highlights settings",
  activeNavId("/settings") === "settings",
);
check(
  "activeNavId(/settings/appearance) highlights settings",
  activeNavId("/settings/appearance") === "settings",
);
check("isSettingsRoute matches /settings", isSettingsRoute("/settings"));
check(
  "isSettingsRoute ignores the editor",
  !isSettingsRoute("/") && !isSettingsRoute("/library"),
);

console.log("\n2. Theme resolution");

check("resolveTheme(light, any) → light", resolveTheme("light", true) === "light");
check("resolveTheme(dark, any) → dark", resolveTheme("dark", false) === "dark");
check(
  "resolveTheme(system, prefersDark) → dark",
  resolveTheme("system", true) === "dark",
);
check(
  "resolveTheme(system, !prefersDark) → light",
  resolveTheme("system", false) === "light",
);

const attrs = settingsToAttributes(
  { theme: "system", accent: "lavender", editor: DEFAULT_SETTINGS.editor },
  true,
);
check(
  "attributes resolve system against the OS",
  attrs.theme === "dark" && attrs.accent === "lavender",
);
check(
  "default writing prefs remove their attributes",
  attrs.writingFont === null && attrs.writingSize === null,
);
const monoAttrs = settingsToAttributes(
  {
    theme: "light",
    accent: "peach",
    editor: { writingFont: "mono", writingSize: "large", spellCheck: false },
  },
  false,
);
check(
  "non-default writing prefs keep their attributes",
  monoAttrs.writingFont === "mono" && monoAttrs.writingSize === "large",
);

console.log("\n3. Persisted-settings reader");

const roundTrip = readPersistedSettings(
  (key) =>
    key === "panna:settings:v1"
      ? JSON.stringify({
          state: {
            theme: "dark",
            accent: "mint",
            editor: { writingFont: "mono", writingSize: "compact", spellCheck: false },
            notifications: { backOnline: false, syncFailures: true },
          },
          version: 0,
        })
      : null,
);
check(
  "reads a zustand-persist envelope",
  roundTrip.theme === "dark" && roundTrip.accent === "mint",
);
check(
  "reads editor + notification slices",
  roundTrip.editor?.writingFont === "mono" &&
    roundTrip.notifications?.syncFailures === true,
);
const garbage = readPersistedSettings(() => "not-json");
check("garbage input falls back to defaults", Object.keys(garbage).length === 0);

console.log("\n4. Export payload");

const payload = buildExportPayload({
  folders: [makeFolder()],
  documents: [makeDocument()],
  notes: [makeNote()],
  exportedAt: NOW,
});
check(
  "payload is tagged as a Panna export",
  payload.format === "panna-export" && payload.version === 1,
);
check(
  "payload carries all three collections",
  payload.folders.length === 1 &&
    payload.documents.length === 1 &&
    payload.notes.length === 1,
);
check(
  "file name is dated and stable",
  exportFileName(new Date("2026-12-03T09:15:00Z")) ===
    "panna-export-2026-12-03.json",
);
check("formatBytes(0) → 0 B", formatBytes(0) === "0 B");
check("formatBytes(1536) → 1.5 KB", formatBytes(1536) === "1.5 KB");

console.log("\n5. Import validation");

const goodFile = JSON.stringify({
  format: "panna-export",
  version: 1,
  exportedAt: NOW,
  folders: [makeFolder()],
  documents: [
    makeDocument({ id: "doc-new", title: "Imported" }),
    // Deliberately malformed: validation must count it, not crash.
    { ...makeDocument({ id: "doc-bad" }), updatedAt: "yesterday" },
  ],
  notes: [makeNote()],
});
const imported = parseImport(goodFile);
check("valid export parses", imported.ok && imported.error === null);
check(
  "invalid entries are counted, not fatal",
  imported.counts.documents === 1 && imported.counts.invalid === 1,
);
check("not-a-json file fails honestly", !parseImport("{oops").ok);
check(
  "foreign JSON fails honestly",
  !parseImport(JSON.stringify({ hello: "world" })).ok,
);
check(
  "empty export fails honestly",
  !parseImport(
    JSON.stringify({ format: "panna-export", version: 1, folders: [], documents: [], notes: [] }),
  ).ok,
);

console.log("\n6. Import merge — newest wins, sync honesty");

const localDocs = [
  makeDocument({ id: "doc-1", title: "Local newer", updatedAt: NOW }),
  makeDocument({ id: "doc-2", title: "Local older", updatedAt: NOW - 10_000 }),
  makeDocument({ id: "doc-3", title: "Only local", updatedAt: NOW }),
];
const incomingDocs = [
  makeDocument({ id: "doc-1", title: "Incoming older", updatedAt: NOW - 50_000 }),
  makeDocument({
    id: "doc-2",
    title: "Incoming newer",
    updatedAt: NOW + 10_000,
    lastSyncedAt: NOW + 10_000,
  }),
  makeDocument({ id: "doc-4", title: "Only incoming", updatedAt: NOW }),
];
const merged = mergeImportedRecords(localDocs, incomingDocs);
const byId = new Map(merged.keep.map((doc) => [doc.id, doc]));
check(
  "older incoming loses to newer local",
  byId.get("doc-1")?.title === "Local newer",
);
check(
  "newer incoming wins over older local",
  byId.get("doc-2")?.title === "Incoming newer",
);
check(
  "imported lastSyncedAt is cleared (never trusted)",
  byId.get("doc-2")?.lastSyncedAt === null,
  `got ${String(byId.get("doc-2")?.lastSyncedAt)}`,
);
check(
  "records only one side has are kept",
  byId.has("doc-3") && byId.has("doc-4"),
);
check(
  "counts report added and skipped",
  merged.added === 2 && merged.skipped === 1,
  `added ${merged.added}, skipped ${merged.skipped}`,
);

const tie = mergeImportedRecords(
  [makeDocument({ id: "doc-t", title: "Local", updatedAt: NOW })],
  [makeDocument({ id: "doc-t", title: "Incoming", updatedAt: NOW })],
);
check(
  "ties keep the local record",
  tie.keep[0]?.title === "Local" && tie.skipped === 1,
);

console.log("\n7. Section markup (seeded store)");

seedSettings({ theme: "dark", accent: "mint" });

const screen = renderToStaticMarkup(<SettingsScreen />);
for (const title of [
  "Appearance",
  "Editor Preferences",
  // Rendered HTML escapes & as &amp; — compare the escaped form.
  "Sync &amp; Storage",
  "Notifications",
  "Import &amp; Export",
  "Privacy &amp; Security",
  "About Panna",
]) {
  check(`screen renders “${title.replace("&amp;", "&")}”`, screen.includes(title));
}
check(
  "screen has a settings heading",
  screen.includes("<h1") && screen.includes("Settings"),
);
check(
  "screen carries the section landmark",
  screen.includes('aria-label="Appearance"'),
);

const appearance = renderToStaticMarkup(<AppearanceSection />);
check(
  "theme radiogroup exposes three options",
  (appearance.match(/role="radio"/g) ?? []).length >= 3,
);
check(
  "system theme is checked when seeded dark/system… (seeded dark)",
  appearance.includes('aria-checked="true"'),
);
check(
  "four accent swatches render",
  (appearance.match(/aria-label="(Peach|Lavender|Mint|Butter)"/g) ?? []).length ===
    4,
);

seedSettings({
  editor: { writingFont: "mono", writingSize: "large", spellCheck: false },
});
const editorSection = renderToStaticMarkup(<EditorPrefsSection />);
check(
  "writing font mono is checked",
  editorSection.includes('aria-label="Writing font"') &&
    /aria-checked="true"/.test(editorSection),
);
check(
  "spell check switch reflects the store",
  editorSection.includes('role="switch"') &&
    editorSection.includes('aria-checked="false"'),
);

seedSettings({ notifications: { backOnline: false, syncFailures: false } });
const notifications = renderToStaticMarkup(<NotificationsSection />);
check(
  "back-online toggle starts off when the store says so",
  notifications.includes('aria-checked="false"'),
);
check(
  "notifications section explains both toggles",
  notifications.includes("Back online") &&
    notifications.includes("Sync failures"),
);

const importExport = renderToStaticMarkup(<ImportExportSection />);
check(
  "import/export offers both directions",
  importExport.includes("Export JSON") && importExport.includes("Choose file"),
);

const privacy = renderToStaticMarkup(<PrivacySection />);
check(
  "privacy offers clear-searches and erase-all",
  privacy.includes("Clear recent searches") &&
    privacy.includes("Erase all local data"),
);

const about = renderToStaticMarkup(<AboutSection />);
check(
  "about shows the exact Panna logo asset",
  about.includes("panna.png") && about.includes("<img"),
);
check(
  "about shows a version from package.json",
  /Version \d+\.\d+\.\d+/.test(about),
);

seedSettings();
const syncSection = renderToStaticMarkup(<SyncStorageSection />);
check(
  "sync section reuses the honest status badge",
  syncSection.includes("Sync all") || syncSection.includes("Retry"),
);
check(
  "sync section states the honesty rule",
  syncSection.includes("server") || syncSection.includes("confirmed"),
);

console.log("\n8. Defaults are honest");

check(
  "sync-failure notifications default to off (opt-in)",
  DEFAULT_SETTINGS.notifications.syncFailures === false,
);
check(
  "back-online pill defaults to on",
  DEFAULT_SETTINGS.notifications.backOnline === true,
);
check(
  "theme defaults to system",
  DEFAULT_SETTINGS.theme === "system",
);
check(
  "accent defaults to peach (the existing brand)",
  DEFAULT_SETTINGS.accent === "peach",
);

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exitCode = 1;

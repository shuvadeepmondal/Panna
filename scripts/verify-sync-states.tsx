/**
 * Verifies every sync state the UI can show, honestly and offline.
 *
 * The five states are exercised through the same pure derivation and the
 * same components the app renders, with the store seeded the way real
 * signals would seed it (connectivity, attempts in flight, stored server
 * confirmations). Nothing here fakes a server: "Synced" cases always come
 * from a stored `lastSyncedAt`, and the no-backend attempt path is covered
 * by the reason constant the engine records.
 *
 * Run with: npx --yes tsx scripts/verify-sync-states.tsx
 */

import { renderToStaticMarkup } from "react-dom/server";
import { ItemInfoPanel } from "../src/components/info/item-info";
import { DocumentList } from "../src/components/library/document-list";
import { NoteCard } from "../src/components/notes/quick-notes";
import { SyncBadge } from "../src/components/sync/sync-badge";
import { SyncItemButton } from "../src/components/sync/sync-item-button";
import { SyncStatusBar } from "../src/components/sync/sync-status-bar";
import type { LibraryDocument } from "../src/lib/documents";
import { describeLastSynced, NEVER_SYNCED_LABEL } from "../src/lib/item-info";
import type { QuickNote } from "../src/lib/quick-notes";
import {
  SYNC_REASON_UNAVAILABLE,
  aggregateSyncState,
  deriveSyncState,
  isServerConfirmed,
  useSyncStore,
  type SyncState,
} from "../src/lib/sync";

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

/** Whether the status bar's single action button is rendered disabled. */
function barDisabled(html: string): boolean {
  const match = html.match(/<button[^>]*>/);
  return match !== null && match[0].includes("disabled");
}

const NOW = Date.UTC(2026, 11, 3, 9, 15);

function seed(patch: {
  online?: boolean;
  running?: boolean;
  inFlight?: string[];
  failures?: Record<string, string>;
  counts?: { synced: number; total: number } | null;
  lastConfirmedAt?: number | null;
  lastRunError?: string | null;
}) {
  // Zustand serves React's server snapshot from the *initial* state, so a
  // seeded render has to move both the initial and the live state.
  Object.assign(useSyncStore.getInitialState(), patch);
  useSyncStore.setState(patch);
}

function baseStore() {
  seed({
    online: true,
    running: false,
    inFlight: [],
    failures: {},
    counts: null,
    lastConfirmedAt: null,
    lastRunError: null,
  });
}

function makeDocument(overrides: Partial<LibraryDocument> = {}): LibraryDocument {
  return {
    id: "doc-1",
    title: "Groceries",
    content: "",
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

console.log("\n1. Pure state derivation");

const ctx = (over: Partial<{ online: boolean; inFlight: string[]; failures: Record<string, string> }> = {}) => ({
  online: true,
  inFlight: [] as string[],
  failures: {} as Record<string, string>,
  ...over,
});

check(
  "never-synced record derives Pending",
  deriveSyncState(makeDocument(), ctx()) === "pending",
);
check(
  "edited-after-sync record derives Pending (lastSyncedAt < updatedAt)",
  deriveSyncState(makeDocument({ lastSyncedAt: NOW - 1_000 }), ctx()) === "pending",
);
check(
  "server-confirmed record derives Synced",
  deriveSyncState(makeDocument({ lastSyncedAt: NOW }), ctx()) === "synced",
);
check(
  "record in flight derives Syncing",
  deriveSyncState(makeDocument(), ctx({ inFlight: ["doc-1"] })) === "syncing",
);
check(
  "record with a real failure derives Failed",
  deriveSyncState(
    makeDocument(),
    ctx({ failures: { "doc-1": SYNC_REASON_UNAVAILABLE } }),
  ) === "failed",
);
check(
  "offline outranks every other signal",
  deriveSyncState(
    makeDocument({ lastSyncedAt: NOW }),
    ctx({ online: false, inFlight: ["doc-1"], failures: { "doc-1": "x" } }),
  ) === "offline",
);
check(
  "in-flight outranks a stored failure",
  deriveSyncState(
    makeDocument(),
    ctx({ inFlight: ["doc-1"], failures: { "doc-1": "x" } }),
  ) === "syncing",
);
check(
  "a stored failure outranks an old confirmation",
  deriveSyncState(
    makeDocument({ lastSyncedAt: NOW }),
    ctx({ failures: { "doc-1": "x" } }),
  ) === "failed",
);
check(
  "isServerConfirmed rejects a confirmation older than the last edit",
  !isServerConfirmed(makeDocument({ lastSyncedAt: NOW - 1 })),
);
check(
  "isServerConfirmed rejects a missing confirmation",
  !isServerConfirmed(makeDocument({ lastSyncedAt: null })),
);

const snapshot = (
  over: Partial<Parameters<typeof aggregateSyncState>[0]> = {},
): Parameters<typeof aggregateSyncState>[0] =>
  ({
    online: true,
    running: false,
    inFlight: [],
    failures: {},
    counts: null,
    ...over,
  }) as Parameters<typeof aggregateSyncState>[0];

check(
  "aggregate: offline wins",
  aggregateSyncState(snapshot({ online: false, failures: { a: "x" } })) === "offline",
);
check(
  "aggregate: an attempt in flight is Syncing",
  aggregateSyncState(snapshot({ inFlight: ["a"], failures: { b: "x" } })) === "syncing",
);
check(
  "aggregate: any real failure is Failed",
  aggregateSyncState(snapshot({ failures: { a: "x" }, counts: { synced: 3, total: 3 } })) === "failed",
);
check(
  "aggregate: every record confirmed is Synced",
  aggregateSyncState(snapshot({ counts: { synced: 3, total: 3 } })) === "synced",
);
check(
  "aggregate: a mixed library is Pending",
  aggregateSyncState(snapshot({ counts: { synced: 2, total: 3 } })) === "pending",
);
check(
  "aggregate: an empty library is never Synced",
  aggregateSyncState(snapshot({ counts: { synced: 0, total: 0 } })) === "pending",
);
check(
  "aggregate: before the first snapshot is Pending, not Synced",
  aggregateSyncState(snapshot({})) === "pending",
);

console.log("\n2. Stored sync date reporting");

check(
  "null confirmation reports the honest fallback",
  describeLastSynced(null) === NEVER_SYNCED_LABEL,
);
check(
  "a stored confirmation is formatted",
  describeLastSynced(NOW).includes("2026"),
);

console.log("\n3. SyncBadge — all five labels");

const LABELS: Record<SyncState, string> = {
  synced: "Synced",
  pending: "Pending",
  syncing: "Syncing…",
  failed: "Failed",
  offline: "Offline",
};

for (const state of Object.keys(LABELS) as SyncState[]) {
  const html = renderToStaticMarkup(
    <SyncBadge state={state} variant="pill" reason={SYNC_REASON_UNAVAILABLE} />,
  );
  check(
    `pill badge shows "${LABELS[state]}"`,
    html.includes(LABELS[state]),
    html.slice(0, 160),
  );
  const dot = renderToStaticMarkup(<SyncBadge state={state} />);
  check(
    `dot badge shows "${LABELS[state]}"`,
    dot.includes(LABELS[state]),
    dot.slice(0, 160),
  );
}

const failedBadge = renderToStaticMarkup(
  <SyncBadge state="failed" variant="pill" reason={SYNC_REASON_UNAVAILABLE} />,
);
check(
  "failed badge carries the friendly reason as its tooltip",
  failedBadge.includes(SYNC_REASON_UNAVAILABLE),
);

console.log("\n4. SyncItemButton — all five faces");

const AR: Record<SyncState, string> = {
  synced: "Synced. Sync again",
  pending: "Pending. Sync now",
  syncing: "Syncing…",
  failed: "Failed. Retry sync",
  offline: "Offline. Sync unavailable",
};

for (const state of Object.keys(AR) as SyncState[]) {
  const html = renderToStaticMarkup(
    <SyncItemButton
      state={state}
      onSync={() => {}}
      itemName="Groceries"
      reason={SYNC_REASON_UNAVAILABLE}
    />,
  );
  const expected =
    state === "failed"
      ? `Groceries: Failed — ${SYNC_REASON_UNAVAILABLE}. Retry sync`
      : `Groceries: ${AR[state]}`;
  check(
    `${state} button names itself honestly`,
    html.includes(`aria-label="${expected.replace(/"/g, "&quot;")}"`),
    html.slice(0, 220),
  );
  const shouldDisable = state === "syncing" || state === "offline";
  check(
    `${state} button ${shouldDisable ? "is" : "is not"} disabled`,
    html.includes("disabled") === shouldDisable,
  );
}

console.log("\n5. SyncStatusBar — aggregate states");

baseStore();
seed({ counts: { synced: 0, total: 2 } });
let bar = renderToStaticMarkup(<SyncStatusBar />);
check("pending bar shows Pending", bar.includes("Pending"));
check("pending bar shows the honest never-synced line", bar.includes(NEVER_SYNCED_LABEL));
check("pending bar offers Sync all", bar.includes("Sync all"));
check("pending bar button is enabled", !barDisabled(bar));

baseStore();
seed({ counts: { synced: 2, total: 2 }, lastConfirmedAt: NOW });
bar = renderToStaticMarkup(<SyncStatusBar />);
check("synced bar shows Synced", bar.includes("Synced"));
check("synced bar shows the last successful sync date", bar.includes("Last synced") && bar.includes("2026"));
check("synced bar never shows the never-synced line", !bar.includes(NEVER_SYNCED_LABEL));

baseStore();
seed({ running: true });
bar = renderToStaticMarkup(<SyncStatusBar />);
check("syncing bar shows Syncing…", bar.includes("Syncing…"));
check("syncing bar disables the action", bar.includes("disabled"));

baseStore();
seed({
  failures: { "doc-1": SYNC_REASON_UNAVAILABLE },
  lastRunError: SYNC_REASON_UNAVAILABLE,
  counts: { synced: 0, total: 1 },
});
bar = renderToStaticMarkup(<SyncStatusBar />);
check("failed bar shows Failed", bar.includes("Failed"));
check("failed bar offers Retry", bar.includes("Retry"));
check("failed bar carries the reason", bar.includes(SYNC_REASON_UNAVAILABLE));
check("failed bar is not stuck on Sync all", !bar.includes("Sync all"));

baseStore();
seed({ online: false, counts: { synced: 1, total: 2 }, lastConfirmedAt: NOW });
bar = renderToStaticMarkup(<SyncStatusBar />);
check("offline bar shows Offline", bar.includes("Offline"));
check("offline bar disables the action", bar.includes("disabled"));
check("offline bar keeps the last sync date visible", bar.includes("Last synced"));

console.log("\n6. Info panel — per-item state and date");

baseStore();
let info = renderToStaticMarkup(
  <ItemInfoPanel
    kind="document"
    id="doc-1"
    title="Groceries"
    createdAt={NOW - 60_000}
    updatedAt={NOW}
    lastSyncedAt={null}
    localPhase="saved"
  />,
);
check("info panel shows Pending for a never-synced item", info.includes("Pending"));
check("info panel shows the never-synced date", info.includes(NEVER_SYNCED_LABEL));
check("info panel offers a sync action", info.includes("Sync now"));
check("info panel keeps local saving separate", info.includes("Saved on this device"));

info = renderToStaticMarkup(
  <ItemInfoPanel
    kind="note"
    id="note-1"
    title="Idea"
    createdAt={NOW - 60_000}
    updatedAt={NOW}
    lastSyncedAt={NOW}
    localPhase="saved"
  />,
);
check("info panel shows Synced for a server-confirmed item", info.includes("Synced"));
check("info panel shows the confirmation date", info.includes("2026"));

baseStore();
seed({ failures: { "doc-1": SYNC_REASON_UNAVAILABLE } });
info = renderToStaticMarkup(
  <ItemInfoPanel
    kind="document"
    id="doc-1"
    title="Groceries"
    createdAt={NOW - 60_000}
    updatedAt={NOW}
    lastSyncedAt={null}
    localPhase="saved"
  />,
);
check("info panel shows Failed with a retry", info.includes("Failed") && info.includes("Retry"));

baseStore();
seed({ online: false });
info = renderToStaticMarkup(
  <ItemInfoPanel
    kind="document"
    id="doc-1"
    title="Groceries"
    createdAt={NOW - 60_000}
    updatedAt={NOW}
    lastSyncedAt={NOW}
    localPhase="saved"
  />,
);
check("info panel shows Offline even for a confirmed item", info.includes("Offline"));

console.log("\n7. Document rows");

baseStore();
let list = renderToStaticMarkup(
  <DocumentList
    documents={[makeDocument()]}
    folders={[]}
    mode="all"
    loading={false}
    onCreate={() => {}}
    onOpen={() => {}}
    onActions={() => {}}
  />,
);
check("row shows the Pending state", list.includes("Pending"));
check("row has a per-document sync button", list.includes("Untitled: Pending. Sync now") || list.includes("Groceries: Pending. Sync now"));

seed({ failures: { "doc-1": SYNC_REASON_UNAVAILABLE } });
list = renderToStaticMarkup(
  <DocumentList
    documents={[makeDocument()]}
    folders={[]}
    mode="all"
    loading={false}
    onCreate={() => {}}
    onOpen={() => {}}
    onActions={() => {}}
  />,
);
check("failed row offers a retry", list.includes("Retry"));

baseStore();
list = renderToStaticMarkup(
  <DocumentList
    documents={[makeDocument({ deletedAt: NOW })]}
    folders={[]}
    mode="trash"
    loading={false}
    onCreate={() => {}}
    onOpen={() => {}}
    onActions={() => {}}
  />,
);
check("trashed documents carry no sync controls", !list.includes("Pending. Sync now"));

console.log("\n8. Note cards");

baseStore();
let card = renderToStaticMarkup(
  <NoteCard
    note={makeNote()}
    onOpen={() => {}}
    syncState="pending"
    syncReason={null}
    onSync={() => {}}
  />,
);
check("note card keeps its open affordance", card.includes('aria-label="Open note Idea"'));
check("note card shows a per-note sync button", card.includes("Idea: Pending. Sync now"));
check(
  "note card has exactly two sibling buttons (never nested)",
  (card.match(/<button/g) ?? []).length === 2 && !/<button[^>]*>[^<]*<button/.test(card),
);

card = renderToStaticMarkup(
  <NoteCard
    note={makeNote()}
    onOpen={() => {}}
    syncState="failed"
    syncReason={SYNC_REASON_UNAVAILABLE}
    onSync={() => {}}
  />,
);
check(
  "failed note card offers the honest retry",
  card.includes(`Failed — ${SYNC_REASON_UNAVAILABLE}. Retry sync`),
);

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);

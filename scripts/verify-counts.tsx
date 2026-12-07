/**
 * Verifies the sidebar's Favorites and Trash tally, offline.
 *
 * The rule runs against the same shape the Dexie-backed store hands out:
 * live documents count as favourites only when starred, trashed documents
 * count only as trash, and anything absent from the store (permanently
 * deleted) is never counted. Run with: npx --yes tsx scripts/verify-counts.tsx
 */

import { countNavDocuments } from "../src/components/layout/nav-counts";

let passed = 0;
let failed = 0;

function check(label: string, ok: boolean, detail = "") {
  if (ok) {
    passed += 1;
    console.log(`  pass  ${label}`);
  } else {
    failed += 1;
    console.log(`  fail  ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

function doc(favorite: boolean, deletedAt: number | null) {
  return { favorite, deletedAt };
}

console.log("count rule");
check(
  "an empty library counts nothing",
  countNavDocuments([]).favorites === 0 && countNavDocuments([]).trash === 0,
);

const starred = countNavDocuments([doc(true, null)]);
check("a live starred document is a favourite", starred.favorites === 1);
check("a live starred document is not trash", starred.trash === 0);

const plain = countNavDocuments([doc(false, null)]);
check("a live unstarred document counts nowhere", plain.favorites === 0 && plain.trash === 0);

const trashed = countNavDocuments([doc(true, 1_700_000_000_000)]);
check("a trashed document counts as trash", trashed.trash === 1);
check(
  "a trashed document never counts as a favourite",
  trashed.favorites === 0,
);

const mixed = countNavDocuments([
  doc(true, null),
  doc(true, null),
  doc(false, null),
  doc(false, 1_700_000_000_000),
  doc(true, 1_700_000_000_000),
]);
check(
  "mixed library tallies each side correctly",
  mixed.favorites === 2 && mixed.trash === 2,
  JSON.stringify(mixed),
);

console.log(
  "\nNote: a permanently deleted document leaves the store entirely, so it\n" +
    "never reaches this tally — the trash count can only ever hold documents\n" +
    "that still exist with a deletedAt.",
);

console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed === 0 ? 0 : 1;

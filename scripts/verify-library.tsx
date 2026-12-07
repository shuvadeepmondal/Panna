/**
 * Verifies the Library list states and sort rules, offline.
 *
 * Everything exercised here is the same code the app runs: the three sort
 * rules (including that sorting never mutates the store's array) and the
 * loading, empty, no-search-results and grid/list rendering paths of the
 * real `DocumentList`.
 *
 * Run with: npx --yes tsx scripts/verify-library.tsx
 */

import { renderToStaticMarkup } from "react-dom/server";
import {
  DocumentList,
  sortLibraryDocuments,
} from "../src/components/library/document-list";
import type { LibraryDocument } from "../src/lib/documents";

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

function doc(
  id: string,
  title: string,
  createdAt: number,
  updatedAt: number,
): LibraryDocument {
  return {
    id,
    title,
    content: "",
    folderId: null,
    favorite: false,
    pinned: false,
    createdAt,
    updatedAt,
    lastSyncedAt: null,
    deletedAt: null,
    version: 1,
  };
}

const docs = [
  doc("c", "Beta notes", 300, 900),
  doc("a", "Alpha plan", 100, 1000),
  doc("b", "gamma draft", 200, 800),
];

console.log("1. Sort rules");
const alpha = sortLibraryDocuments(docs, "alpha").map((d) => d.title);
check(
  "alphabetical is case-insensitive",
  JSON.stringify(alpha) ===
    JSON.stringify(["Alpha plan", "Beta notes", "gamma draft"]),
  JSON.stringify(alpha),
);

const created = sortLibraryDocuments(docs, "created").map((d) => d.id);
check(
  "created sorts newest first",
  JSON.stringify(created) === JSON.stringify(["c", "b", "a"]),
  JSON.stringify(created),
);

const edited = sortLibraryDocuments(docs, "edited").map((d) => d.id);
check(
  "edited sorts latest activity first",
  JSON.stringify(edited) === JSON.stringify(["a", "c", "b"]),
  JSON.stringify(edited),
);

check(
  "sorting never mutates the input",
  docs[0].id === "c" && docs[1].id === "a" && docs[2].id === "b",
);

console.log("2. Loading state");
const loadingHtml = renderToStaticMarkup(
  <DocumentList
    documents={[]}
    folders={[]}
    mode="all"
    loading={true}
    onCreate={() => {}}
    onOpen={() => {}}
    onActions={() => {}}
    view="grid"
  />,
);
check("loading shows skeletons", loadingHtml.includes("animate-pulse"));
check("loading hides empty copy", !loadingHtml.includes("No documents yet"));

console.log("3. Empty state");
const emptyHtml = renderToStaticMarkup(
  <DocumentList
    documents={[]}
    folders={[]}
    mode="all"
    loading={false}
    onCreate={() => {}}
    onOpen={() => {}}
    onActions={() => {}}
    view="list"
  />,
);
check("empty library says so", emptyHtml.includes("No documents yet"));
check("empty offers New document", emptyHtml.includes("New document"));

console.log("4. No-search-results state");
const noResultsHtml = renderToStaticMarkup(
  <DocumentList
    documents={[]}
    folders={[]}
    mode="all"
    loading={false}
    onCreate={() => {}}
    onOpen={() => {}}
    onActions={() => {}}
    view="grid"
    query="zzzz"
    onClearSearch={() => {}}
  />,
);
check(
  "search miss names the query",
  noResultsHtml.includes("No documents match") &&
    noResultsHtml.includes("zzzz"),
);
check("search miss offers Clear search", noResultsHtml.includes("Clear search"));

console.log("5. Grid cards");
const gridHtml = renderToStaticMarkup(
  <DocumentList
    documents={docs}
    folders={[]}
    mode="all"
    loading={false}
    onCreate={() => {}}
    onOpen={() => {}}
    onActions={() => {}}
    view="grid"
  />,
);
check(
  "grid renders every title",
  docs.every((d) => gridHtml.includes(d.title)),
);
check("grid shows an edited date", /Edited \d{1,2} \w{3} \d{4}/.test(gridHtml));
check(
  "grid has an open control per card",
  (gridHtml.match(/Open document/g) ?? []).length === 3,
);
check(
  "grid has an actions control per card",
  (gridHtml.match(/Document actions/g) ?? []).length === 3,
);
check(
  "grid fills the width it is given",
  gridHtml.includes("repeat(auto-fill,minmax(min(100%,16rem),1fr))"),
);
check(
  "grid never forces a squeezing column count",
  !gridHtml.includes("xl:grid-cols-3"),
);

console.log("6. List cards");
const listHtml = renderToStaticMarkup(
  <DocumentList
    documents={docs}
    folders={[]}
    mode="all"
    loading={false}
    onCreate={() => {}}
    onOpen={() => {}}
    onActions={() => {}}
    view="list"
    query=""
  />,
);
check(
  "list renders every title",
  docs.every((d) => listHtml.includes(d.title)),
);
check("list stays a compact row", listHtml.includes("min-h-16"));
check("list hides the grid footer", !listHtml.includes("No folder"));

console.log("");
console.log(`${passed} passed, ${failed} failed`);
if (failed > 0) process.exitCode = 1;

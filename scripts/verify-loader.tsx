/**
 * Verifies the branded loader, offline.
 *
 * Exercises the real `PannaLoader` markup through `renderToStaticMarkup`
 * (it is pure markup, so the same render path runs in a route's
 * `loading.tsx`), then checks the stylesheet and the two route files
 * that are wired to it: the keyframes, the reduced-motion rest state,
 * and that no pulse-only fallbacks were left behind on the document
 * route.
 *
 * Run with: npx --yes tsx scripts/verify-loader.tsx
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { PannaLoader } from "../src/components/shared/panna-loader";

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

const root = join(__dirname, "..");
const css = readFileSync(join(root, "app/globals.css"), "utf8");
const routeLoading = readFileSync(join(root, "app/loading.tsx"), "utf8");
const documentPage = readFileSync(
  join(root, "app/document/[id]/page.tsx"),
  "utf8",
);

console.log("1. Announcements");
const basic = renderToStaticMarkup(
  <PannaLoader size="md" label="Loading your library" />,
);
check("carries role=status", basic.includes('role="status"'));
check("carries aria-busy", basic.includes('aria-busy="true"'));
check("announces the label to screen readers", basic.includes("sr-only") && basic.includes("Loading your library"));
check("hides the artwork from screen readers", basic.includes('aria-hidden="true"'));

console.log("2. The note itself");
check("draws the sticky note", basic.includes("panna-loader__note"));
check("draws the tape strip", basic.includes("rounded-[3px]"));
check(
  "draws three written lines",
  (basic.match(/panna-loader__line/g) ?? []).length === 3,
);
check(
  "staggers the lines so they write in turn",
  basic.includes("animation-delay:0ms") &&
    basic.includes("animation-delay:160ms") &&
    basic.includes("animation-delay:320ms"),
);

console.log("3. Wordmark and caption");
const bare = renderToStaticMarkup(<PannaLoader size="sm" />);
check("no wordmark unless asked", !bare.includes("panna-loader__wordmark"));
check(
  "wordmark when asked",
  renderToStaticMarkup(<PannaLoader showWordmark />).includes("panna-loader__wordmark"),
);
const captioned = renderToStaticMarkup(
  <PannaLoader caption="Opening your document…" />,
);
check(
  "caption is shown",
  captioned.includes("Opening your document…"),
);
check(
  "caption stays decorative for screen readers",
  /aria-hidden="true"[^>]*>Opening your document…/.test(captioned),
);

console.log("4. Sizes");
check("sm is the compact mark", bare.includes("size-9"));
check(
  "md is the page mark",
  basic.includes("size-16"),
);
check(
  "lg is the hero mark",
  renderToStaticMarkup(<PannaLoader size="lg" />).includes("size-24"),
);

console.log("5. Stylesheet");
check("sway keyframes exist", css.includes("@keyframes panna-loader-sway"));
check("write-on keyframes exist", css.includes("@keyframes panna-loader-write"));
check("wordmark keyframes exist", css.includes("@keyframes panna-loader-breathe"));
check(
  "note animation is defined",
  css.includes(".panna-loader__note {") && css.includes("panna-loader-sway 2s"),
);
check(
  "reduced motion rests the note",
  /prefers-reduced-motion[\s\S]*?\.panna-loader__note \{[^}]*animation: none/.test(css),
);
check(
  "reduced motion keeps the lines visible",
  /prefers-reduced-motion[\s\S]*?\.panna-loader__line \{[^}]*animation: none[\s\S]*?opacity: 1/.test(css),
);
check(
  "reduced motion keeps the wordmark visible",
  /prefers-reduced-motion[\s\S]*?\.panna-loader__wordmark \{[^}]*animation: none/.test(css),
);

console.log("6. Wired into the routes");
check("root loading.tsx uses the branded loader", routeLoading.includes("PannaLoader"));
check(
  "document route streams in behind the branded loader",
  documentPage.includes("PannaLoader") && !documentPage.includes("animate-pulse"),
);
check(
  "no pulse-only fallback left on the document route",
  !documentPage.includes("EditorFallback") || !documentPage.includes("animate-pulse"),
);

console.log("");
console.log(`${passed} passed, ${failed} failed`);
if (failed > 0) process.exitCode = 1;

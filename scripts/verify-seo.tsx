/**
 * Verifies the SEO foundation, offline — the same modules the app runs.
 *
 * Covers what a curl of the built site would show but can be checked
 * without a server: the production origin, canonical wiring, robots and
 * sitemap coverage, and that every JSON-LD node is well-formed and
 * factual. Run with: npx --yes tsx scripts/verify-seo.tsx
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  HOME_FAQ,
  SITE_DESCRIPTION,
  breadcrumbJsonLd,
  faqJsonLd,
  jsonLdScript,
  organizationJsonLd,
  pageOpenGraph,
  pageTwitter,
  softwareApplicationJsonLd,
  webSiteJsonLd,
} from "../src/lib/seo";
import { absoluteUrl, siteUrl } from "../src/lib/site";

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

function read(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

console.log("site origin");
check(
  "siteUrl defaults to the deployed origin",
  siteUrl === "https://panna-iota.vercel.app",
  siteUrl,
);
check(
  "absoluteUrl joins site-relative paths",
  absoluteUrl("/library") === "https://panna-iota.vercel.app/library",
  absoluteUrl("/library"),
);

console.log("JSON-LD");
const website = webSiteJsonLd();
check("WebSite names Panna", website.name === "Panna");
check(
  "WebSite points at the production origin",
  website.url === "https://panna-iota.vercel.app/",
  String(website.url),
);

const app = softwareApplicationJsonLd();
check("SoftwareApplication is a productivity app", app.applicationCategory === "ProductivityApplication");
check("SoftwareApplication declares a free offer", (app.offers as { price?: string }).price === "0");
check("SoftwareApplication carries an image", typeof app.image === "string");

const org = organizationJsonLd();
check(
  "Organization has a logo",
  ((org.logo as { url?: string } | undefined)?.url?.endsWith("/panna.png") ??
    false) === true,
);

const crumbs = breadcrumbJsonLd([
  { name: "Panna", path: "/" },
  { name: "Document Library", path: "/library" },
]) as { itemListElement?: { position?: number; item?: string }[] };
check("Breadcrumb starts at position 1", crumbs.itemListElement?.[0]?.position === 1);
check(
  "Breadcrumb items are absolute",
  crumbs.itemListElement?.[1]?.item === "https://panna-iota.vercel.app/library",
  String(crumbs.itemListElement?.[1]?.item),
);

const faq = faqJsonLd(HOME_FAQ) as {
  mainEntity?: { name?: string; acceptedAnswer?: { text?: string } }[];
};
check(
  "FAQPage mirrors every visible question",
  faq.mainEntity?.length === HOME_FAQ.length,
  `${faq.mainEntity?.length} vs ${HOME_FAQ.length}`,
);
check(
  "FAQPage answers match the visible answers",
  faq.mainEntity?.every(
    (entry, index) =>
      entry.name === HOME_FAQ[index].question &&
      entry.acceptedAnswer?.text === HOME_FAQ[index].answer,
  ) ?? false,
);

const script = jsonLdScript([website]);
check(
  "jsonLdScript emits parseable JSON",
  typeof script.dangerouslySetInnerHTML.__html === "string" &&
    JSON.parse(script.dangerouslySetInnerHTML.__html).length === 1,
);
check("script tag has the JSON-LD type", script.type === "application/ld+json");

console.log("page metadata");
const homeOg = pageOpenGraph("T", "D", "/") as unknown as
  | { images?: { alt?: string }[] }
  | undefined;
const ogImages = homeOg?.images ?? [];
check("Open Graph carries the brand image", ogImages.length === 1);
check("Open Graph image has alt text", Boolean(ogImages[0]?.alt));
const homeTwitter = pageTwitter("T", "D") as unknown as
  | { card?: string; images?: unknown[] }
  | undefined;
check("Twitter card is a large image card", homeTwitter?.card === "summary_large_image");
check("Twitter card carries the image", (homeTwitter?.images?.length ?? 0) === 1);
const noUrlOg = pageOpenGraph("T", "D");
check("Open Graph url is optional", !("url" in (noUrlOg ?? {})));

console.log("FAQ copy");
check("at least four questions", HOME_FAQ.length >= 4);
check(
  "every entry has a question and an answer",
  HOME_FAQ.every(
    (entry) => entry.question.trim().length > 0 && entry.answer.trim().length > 0,
  ),
);
check(
  "answers state Panna is free and offline",
  HOME_FAQ.some((entry) => /free/i.test(entry.answer)) &&
    HOME_FAQ.some((entry) => /offline/i.test(entry.answer)),
);

console.log("route wiring");
const layout = read("app/layout.tsx");
check("root layout declares no canonical", !layout.includes("canonical"));
check("root layout sets metadataBase", layout.includes("metadataBase"));

const robots = read("app/robots.ts");
check("robots allows the app", robots.includes('allow: "/"'));
check("robots never blocks /_next/", !robots.includes("/_next/"));
check("robots advertises the sitemap", robots.includes("sitemap.xml"));

const sitemap = read("app/sitemap.ts");
for (const path of ["/library", "/quick-notes", "/settings"]) {
  check(`sitemap lists ${path}`, sitemap.includes(path));
}

const canonicals: Record<string, string> = {
  "app/page.tsx": 'canonical: "/"',
  "app/library/page.tsx": 'canonical: "/library"',
  "app/quick-notes/page.tsx": 'canonical: "/quick-notes"',
  "app/settings/page.tsx": 'canonical: "/settings"',
};
for (const [file, needle] of Object.entries(canonicals)) {
  check(`${file} declares its canonical`, read(file).includes(needle));
}

const privatePages: Record<string, string> = {
  "app/document/[id]/page.tsx": "index: false",
  "app/favorites/page.tsx": "index: false",
  "app/trash/page.tsx": "index: false",
};
for (const [file, needle] of Object.entries(privatePages)) {
  const source = read(file);
  check(`${file} is kept out of the index`, source.includes(needle));
}

const home = read("app/page.tsx");
check("home emits FAQ JSON-LD", home.includes("faqJsonLd"));
check("home uses the shared description", home.includes("HOME_DESCRIPTION"));
check(
  "shared description mentions offline and local-first",
  /offline/i.test(SITE_DESCRIPTION) && /local-first/i.test(SITE_DESCRIPTION),
);

const about = read("src/components/settings/about.tsx");
check(
  "About carries “Panna, powered by SDM”",
  about.includes("Panna, powered by") && about.includes("SDM"),
);

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed === 0 ? 0 : 1;

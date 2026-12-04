import withSerwistInit from "@serwist/next";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import type { NextConfig } from "next";
import path from "node:path";

// A revision helps Serwist version precached pages so a new deploy never
// serves a stale offline shell.
const revision =
  spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" })
    .stdout?.trim() || crypto.randomUUID();

const manifestRevision = createHash("md5")
  .update(readFileSync("app/manifest.json"))
  .digest("hex");

// Hash the prerendered offline shell itself so a rebuild that changes its
// chunk URLs always forces a refetch. Before the first build there is no
// prerendered HTML yet, so fall back to the git HEAD.
const offlineShellPath = path.join(
  process.cwd(),
  ".next/server/app/~offline.html",
);
const offlineShellRevision = existsSync(offlineShellPath)
  ? createHash("md5").update(readFileSync(offlineShellPath)).digest("hex")
  : revision;

/**
 * Precache everything in `public/`. Serwist skips its own public-file glob
 * whenever `additionalPrecacheEntries` is set, so the two are merged here.
 * The service worker files themselves are never precached.
 */
const publicDir = path.join(process.cwd(), "public");
const isServiceWorkerFile = (file: string) =>
  /(^|[\\/])(sw\.js|sw\.js\.map|swe-worker-.*)$/.test(file);

const publicPrecacheEntries = readdirSync(publicDir, { recursive: true })
  .map(String)
  .filter((file) => !isServiceWorkerFile(file))
  .filter((file) => statSync(path.join(publicDir, file)).isFile())
  .map((file) => ({
    url: `/${file.split(path.sep).join("/")}`,
    revision: createHash("md5")
      .update(readFileSync(path.join(publicDir, file)))
      .digest("hex"),
  }));

const withSerwist = withSerwistInit({
  // The service worker only ships in production builds. Development runs on
  // Turbopack, where Serwist's webpack integration is intentionally inert.
  disable: process.env.NODE_ENV !== "production",
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  // Cache each client-side navigation's document so every visited route
  // keeps working offline, not just the ones loaded by full page loads.
  cacheOnNavigation: true,
  // Keep the open tab when the connection returns; the ConnectionStatus
  // strip shows a friendly "Back online" toast instead of a jarring reload.
  reloadOnOnline: false,
  // The navigation entry worker is fetched by the page script at runtime;
  // precaching it would pin every historical hash into the manifest.
  exclude: [/swe-worker-/],
  additionalPrecacheEntries: [
    ...publicPrecacheEntries,
    { url: "/~offline", revision: offlineShellRevision },
    { url: "/manifest.json", revision: manifestRevision },
  ],
});

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
};

export default withSerwist(nextConfig);

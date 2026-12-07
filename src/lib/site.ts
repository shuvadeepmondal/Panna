const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();

/**
 * The canonical origin every absolute URL is built from — canonicals,
 * Open Graph, JSON-LD, robots and the sitemap all read it. Defaults to
 * the deployed Panna site so production never emits localhost URLs;
 * `NEXT_PUBLIC_SITE_URL` overrides it per environment.
 */
export const siteUrl = configuredUrl
  ? new URL(configuredUrl).toString().replace(/\/$/, "")
  : "https://panna-iota.vercel.app";

/** Joins a site-relative path onto the canonical origin. */
export function absoluteUrl(path = "/"): string {
  return `${siteUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

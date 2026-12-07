import type { MetadataRoute } from "next";
import { siteUrl } from "../src/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        /* Only the serverless API is off-limits — never the framework's
           asset directory, which holds the CSS and JavaScript Google
           needs to render the page. */
        disallow: "/api/",
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}

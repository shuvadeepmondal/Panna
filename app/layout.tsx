import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Geist_Mono } from "next/font/google";
import { AppShell } from "../src/components/layout/app-shell";
import { siteUrl } from "../src/lib/site";
import {
  HOME_DESCRIPTION,
  HOME_TITLE,
  SITE_DESCRIPTION,
  SITE_NAME,
  jsonLdScript,
  organizationJsonLd,
  pageOpenGraph,
  pageTwitter,
  softwareApplicationJsonLd,
  webSiteJsonLd,
} from "../src/lib/seo";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  variable: "--font-panna-sans",
  subsets: ["latin"],
  display: "swap",
});

const mono = Geist_Mono({
  variable: "--font-panna-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: HOME_TITLE,
    template: "%s | Panna",
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "Panna",
    "online notes app",
    "offline notes app",
    "free document editor",
    "online document writing tool",
    "local-first notes application",
    "PWA notes app",
    "note taking",
    "writing app",
    "digital notebook",
    "creative notes",
  ],
  applicationName: SITE_NAME,
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: SITE_NAME,
  },
  openGraph: pageOpenGraph(HOME_TITLE, HOME_DESCRIPTION, "/"),
  twitter: pageTwitter(HOME_TITLE, SITE_DESCRIPTION),
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: [
      { url: "/icons/icon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-180.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#fdfaf3",
  viewportFit: "cover",
};

/**
 * Paints the stored theme, accent and writing preferences before first
 * paint, so a dark-mode user never sees a cream flash and an accent
 * change survives a reload. Mirrors `settingsToAttributes` exactly —
 * keep the two in step.
 */
const themeBootstrap = `
(function () {
  try {
    var raw = window.localStorage.getItem("panna:settings:v1");
    if (!raw) return;
    var parsed = JSON.parse(raw);
    var s = (parsed && typeof parsed === "object" && parsed.state) ? parsed.state : parsed;
    if (!s || typeof s !== "object") return;
    var root = document.documentElement;
    var theme = s.theme === "light" || s.theme === "dark" ? s.theme : null;
    if (theme === null) {
      theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    root.dataset.theme = theme;
    if (s.accent === "peach" || s.accent === "lavender" || s.accent === "mint" || s.accent === "butter") {
      root.dataset.accent = s.accent;
    }
    var editor = s.editor;
    if (editor && typeof editor === "object") {
      if (editor.writingFont === "mono") root.dataset.writingFont = "mono";
      if (editor.writingSize === "compact" || editor.writingSize === "large") {
        root.dataset.writingSize = editor.writingSize;
      }
    }
  } catch (e) {
    /* Preferences are a nicety; never block the app on them. */
  }
})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  /* Site-wide graph: what Panna is, that it is free, and who publishes it. */
  const siteGraph = jsonLdScript([
    webSiteJsonLd(),
    softwareApplicationJsonLd(),
    organizationJsonLd(),
  ]);

  return (
    <html
      lang="en"
      className={`${sans.variable} ${mono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* The script runs before paint; React never manages these
            data-attributes, so hydration stays warning-free. */}
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body className="min-h-full flex flex-col">
        <script {...siteGraph} />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}

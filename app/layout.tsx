import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Geist_Mono } from "next/font/google";
import { AppShell } from "../src/components/layout/app-shell";
import { siteUrl } from "../src/lib/site";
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
    default: "Panna - Your Creative Digital Notebook",
    template: "%s | Panna",
  },
  description:
    "Panna is a calm, creative digital notebook for notes, writing, and everyday ideas.",
  keywords: [
    "Panna",
    "digital notebook",
    "note taking",
    "writing app",
    "creative notes",
    "online notebook",
  ],
  applicationName: "Panna",
  manifest: "/manifest.json",
  alternates: {
    canonical: "/",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Panna",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "Panna",
    title: "Panna - Your Creative Digital Notebook",
    description:
      "A calm, beautiful workspace for notes, writing, and everyday ideas.",
    images: [
      {
        url: "/panna.png",
        width: 2000,
        height: 2000,
        alt: "Panna",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "Panna - Your Creative Digital Notebook",
    description:
      "A calm, beautiful workspace for notes, writing, and everyday ideas.",
    images: ["/panna.png"],
  },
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
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Panna",
    applicationCategory: "ProductivityApplication",
    operatingSystem: "Web",
    url: siteUrl,
    description:
      "Panna is a calm, creative digital notebook for notes, writing, and everyday ideas.",
    image: `${siteUrl}/panna.png`,
  };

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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}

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
  alternates: {
    canonical: "/",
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
        width: 1024,
        height: 1024,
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
    icon: "/panna.png",
    apple: "/panna.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#fdfaf3",
  viewportFit: "cover",
};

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
    >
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

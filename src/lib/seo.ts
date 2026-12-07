import type { Metadata } from "next";
import { absoluteUrl } from "./site";

export const SITE_NAME = "Panna";

/** Fallback meta description and the copy every JSON-LD node repeats. */
export const SITE_DESCRIPTION =
  "Panna is a free online notes app and document editor that works offline — a calm, local-first writing workspace where your notes stay on your device.";

export const HOME_TITLE =
  "Panna — Free Online Notes App & Offline Document Editor";
export const HOME_DESCRIPTION =
  "Panna is a free document editor and online notes app that works offline — a calm, local-first writing workspace where your notes stay on your device.";

export const LIBRARY_TITLE = "Document Library";
export const LIBRARY_DESCRIPTION =
  "Every document you have written, gathered into folders you organise yourself — with search, favourites, pinning and a trash you control.";

export const QUICK_NOTES_TITLE = "Quick Notes";
export const QUICK_NOTES_DESCRIPTION =
  "Capture ideas, reminders and random thoughts before they disappear — quick notes that save locally and keep working offline.";

export const SETTINGS_TITLE = "Settings";
export const SETTINGS_DESCRIPTION =
  "Appearance, editor preferences, sync, notifications, import and export, privacy and about Panna.";

export const FAVORITES_TITLE = "Favorites";
export const FAVORITES_DESCRIPTION =
  "The documents you star, kept close and separate from the ones you pin.";

export const TRASH_TITLE = "Trash";
export const TRASH_DESCRIPTION =
  "Deleted documents wait here until you restore them or delete them for good.";

export const DOCUMENT_TITLE = "Document Editor";
export const DOCUMENT_DESCRIPTION =
  "The writing canvas for one document from your library — focused, distraction-free writing that autosaves to this device.";

export interface FaqEntry {
  question: string;
  answer: string;
}

/**
 * The questions the homepage answers in plain sight. One source of truth:
 * the visible FAQ block and the FAQPage JSON-LD are rendered from this
 * array, so the schema can never drift from the copy readers see.
 */
export const HOME_FAQ: FaqEntry[] = [
  {
    question: "Is Panna free to use?",
    answer:
      "Yes. Panna is free — no subscription, no paywall and no account to create. Open it and start writing.",
  },
  {
    question: "Does Panna work offline?",
    answer:
      "Yes — Panna works offline. It installs as a progressive web app and caches itself, so you can open it and keep writing without an internet connection. Your work is saved on the device.",
  },
  {
    question: "Do I need an account?",
    answer:
      "No. There is no sign-up and no login. Everything you write stays in this browser's storage on this device.",
  },
  {
    question: "Where are my notes stored?",
    answer:
      "In this device's local storage, using a local-first approach — nothing is uploaded, and your notes never leave your device.",
  },
  {
    question: "What can I write with Panna?",
    answer:
      "Longer documents with folders, favourites, pinning and search, plus quick notes for anything short — one notebook for both.",
  },
];

/** Per-page Open Graph tags, complete on their own (images included). */
export function pageOpenGraph(
  title: string,
  description: string,
  path?: string,
): Metadata["openGraph"] {
  return {
    type: "website",
    locale: "en_US",
    ...(path ? { url: path } : {}),
    siteName: SITE_NAME,
    title,
    description,
    images: [
      {
        url: "/panna.png",
        width: 2000,
        height: 2000,
        alt: "Panna — a calm, creative digital notebook",
      },
    ],
  };
}

/** Per-page Twitter card, complete on its own. */
export function pageTwitter(
  title: string,
  description: string,
): Metadata["twitter"] {
  return {
    card: "summary_large_image",
    title,
    description,
    images: ["/panna.png"],
  };
}

type JsonLdNode = Record<string, unknown>;

export function webSiteJsonLd(): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: absoluteUrl("/"),
    description: SITE_DESCRIPTION,
    inLanguage: "en",
  };
}

export function softwareApplicationJsonLd(): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    url: absoluteUrl("/"),
    description: SITE_DESCRIPTION,
    applicationCategory: "ProductivityApplication",
    operatingSystem: "Web",
    inLanguage: "en",
    image: absoluteUrl("/panna.png"),
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };
}

export function organizationJsonLd(): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: absoluteUrl("/"),
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl("/panna.png"),
      width: 2000,
      height: 2000,
    },
  };
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function breadcrumbJsonLd(items: BreadcrumbItem[]): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function faqJsonLd(entries: FaqEntry[]): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: entries.map((entry) => ({
      "@type": "Question",
      name: entry.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: entry.answer,
      },
    })),
  };
}

/** Wraps nodes in the single script tag every page renders. */
export function jsonLdScript(nodes: JsonLdNode[]): {
  type: "application/ld+json";
  dangerouslySetInnerHTML: { __html: string };
} {
  return {
    type: "application/ld+json",
    dangerouslySetInnerHTML: { __html: JSON.stringify(nodes) },
  };
}

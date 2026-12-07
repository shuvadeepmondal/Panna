import type { Metadata } from "next";
import { QuickNotes } from "../../src/components/notes/quick-notes";
import {
  QUICK_NOTES_DESCRIPTION,
  QUICK_NOTES_TITLE,
  breadcrumbJsonLd,
  jsonLdScript,
  pageOpenGraph,
  pageTwitter,
} from "../../src/lib/seo";

export const metadata: Metadata = {
  title: QUICK_NOTES_TITLE,
  description: QUICK_NOTES_DESCRIPTION,
  alternates: {
    canonical: "/quick-notes",
  },
  openGraph: pageOpenGraph(
    `${QUICK_NOTES_TITLE} | Panna`,
    QUICK_NOTES_DESCRIPTION,
    "/quick-notes",
  ),
  twitter: pageTwitter(`${QUICK_NOTES_TITLE} | Panna`, QUICK_NOTES_DESCRIPTION),
};

export default function QuickNotesPage() {
  return (
    <>
      <script
        {...jsonLdScript([
          breadcrumbJsonLd([
            { name: "Panna", path: "/" },
            { name: QUICK_NOTES_TITLE, path: "/quick-notes" },
          ]),
        ])}
      />
      <QuickNotes />
    </>
  );
}

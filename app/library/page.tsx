import type { Metadata } from "next";
import { DocumentLibrary } from "../../src/components/library/document-library";
import {
  LIBRARY_DESCRIPTION,
  LIBRARY_TITLE,
  breadcrumbJsonLd,
  jsonLdScript,
  pageOpenGraph,
  pageTwitter,
} from "../../src/lib/seo";

export const metadata: Metadata = {
  title: LIBRARY_TITLE,
  description: LIBRARY_DESCRIPTION,
  alternates: {
    canonical: "/library",
  },
  openGraph: pageOpenGraph(
    `${LIBRARY_TITLE} | Panna`,
    LIBRARY_DESCRIPTION,
    "/library",
  ),
  twitter: pageTwitter(`${LIBRARY_TITLE} | Panna`, LIBRARY_DESCRIPTION),
};

export default function LibraryPage() {
  return (
    <>
      <script
        {...jsonLdScript([
          breadcrumbJsonLd([
            { name: "Panna", path: "/" },
            { name: LIBRARY_TITLE, path: "/library" },
          ]),
        ])}
      />
      <DocumentLibrary mode="all" />
    </>
  );
}

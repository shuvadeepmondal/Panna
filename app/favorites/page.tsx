import type { Metadata } from "next";
import { DocumentLibrary } from "../../src/components/library/document-library";
import {
  FAVORITES_DESCRIPTION,
  FAVORITES_TITLE,
  pageOpenGraph,
  pageTwitter,
} from "../../src/lib/seo";

/**
 * A personal view over the library, not a destination of its own — linked
 * from the sidebar but kept out of the index so it never competes with
 * the Library page for the same documents.
 */
export const metadata: Metadata = {
  title: FAVORITES_TITLE,
  description: FAVORITES_DESCRIPTION,
  robots: {
    index: false,
    follow: true,
  },
  openGraph: pageOpenGraph(
    `${FAVORITES_TITLE} | Panna`,
    FAVORITES_DESCRIPTION,
    "/favorites",
  ),
  twitter: pageTwitter(`${FAVORITES_TITLE} | Panna`, FAVORITES_DESCRIPTION),
};

export default function FavoritesPage() {
  return <DocumentLibrary mode="favorites" />;
}

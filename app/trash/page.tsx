import type { Metadata } from "next";
import { DocumentLibrary } from "../../src/components/library/document-library";
import {
  TRASH_DESCRIPTION,
  TRASH_TITLE,
  pageOpenGraph,
  pageTwitter,
} from "../../src/lib/seo";

/**
 * A personal view over deleted documents — linked from the sidebar but
 * kept out of the index, since it only ever lists the reader's own
 * trash and would thin out the Library's signals.
 */
export const metadata: Metadata = {
  title: TRASH_TITLE,
  description: TRASH_DESCRIPTION,
  robots: {
    index: false,
    follow: true,
  },
  openGraph: pageOpenGraph(
    `${TRASH_TITLE} | Panna`,
    TRASH_DESCRIPTION,
    "/trash",
  ),
  twitter: pageTwitter(`${TRASH_TITLE} | Panna`, TRASH_DESCRIPTION),
};

export default function TrashPage() {
  return <DocumentLibrary mode="trash" />;
}

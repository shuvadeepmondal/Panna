import type { Metadata } from "next";
import { DocumentLibrary } from "../../src/components/library/document-library";

export const metadata: Metadata = {
  title: "Favorites · Panna",
  description:
    "The documents you star, kept close and separate from the ones you pin.",
};

export default function FavoritesPage() {
  return <DocumentLibrary mode="favorites" />;
}

import type { Metadata } from "next";
import { DocumentLibrary } from "../../src/components/library/document-library";

export const metadata: Metadata = {
  title: "Library · Panna",
  description:
    "Every document you have written, gathered into folders you organise yourself.",
};

export default function LibraryPage() {
  return <DocumentLibrary mode="all" />;
}

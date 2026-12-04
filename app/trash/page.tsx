import type { Metadata } from "next";
import { DocumentLibrary } from "../../src/components/library/document-library";

export const metadata: Metadata = {
  title: "Trash · Panna",
  description:
    "Deleted documents wait here until you restore them or delete them for good.",
};

export default function TrashPage() {
  return <DocumentLibrary mode="trash" />;
}

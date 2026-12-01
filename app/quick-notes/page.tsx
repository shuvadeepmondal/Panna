import type { Metadata } from "next";
import { QuickNotes } from "../../src/components/notes/quick-notes";

export const metadata: Metadata = {
  title: "Quick Notes · Panna",
  description:
    "Capture ideas, reminders and random thoughts before they disappear.",
};

export default function QuickNotesPage() {
  return <QuickNotes />;
}

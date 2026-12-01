import type { QuickNoteColor } from "../../lib/quick-notes";

/** How each paper tint is painted across the Quick Notes screens. */
export interface NoteTint {
  /** Card surface. */
  card: string;
  /** Tiny colour marker in the card corner. */
  dot: string;
  /** Swatch in the editor's colour picker. */
  swatch: string;
}

export const NOTE_TINTS: Record<QuickNoteColor, NoteTint> = {
  peach: {
    card: "bg-peach-50 border-peach-200",
    dot: "bg-peach-400",
    swatch: "bg-peach-300",
  },
  lavender: {
    card: "bg-lavender-50 border-lavender-200",
    dot: "bg-lavender-400",
    swatch: "bg-lavender-300",
  },
  mint: {
    card: "bg-mint-50 border-mint-200",
    dot: "bg-mint-400",
    swatch: "bg-mint-300",
  },
  butter: {
    card: "bg-butter-50 border-butter-200",
    dot: "bg-butter-400",
    swatch: "bg-butter-300",
  },
};

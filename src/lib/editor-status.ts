/**
 * What the writing canvas is currently doing, published for the desktop
 * workspace header sitting above the scroll area.
 *
 * The header and the editor are siblings in the shell rather than
 * parent/child, so the live title and save phase travel through this
 * tiny store instead of being hardcoded — the header must never claim
 * "Untitled" while the canvas holds a real heading.
 */

import { create } from "zustand";
import type { AutosavePhase } from "./autosave";

export interface EditorStatus {
  /** Plain title of the open draft; empty means "Untitled". */
  title: string;
  phase: AutosavePhase;
  words: number;
  characters: number;
}

const EMPTY: EditorStatus = { title: "", phase: "saved", words: 0, characters: 0 };

interface EditorStatusStore extends EditorStatus {
  publish: (status: EditorStatus) => void;
  clear: () => void;
}

export const useEditorStatus = create<EditorStatusStore>((set) => ({
  ...EMPTY,
  publish: (status) => set(status),
  clear: () => set(EMPTY),
}));

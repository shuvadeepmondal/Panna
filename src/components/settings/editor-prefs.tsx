"use client";

import { Type } from "lucide-react";
import { useSettingsStore } from "../../lib/settings-store";
import type { WritingFont, WritingSize } from "../../lib/settings-store";
import {
  SegmentedControl,
  SettingRow,
  SettingsSection,
  Toggle,
} from "./primitives";

const FONT_OPTIONS: { value: WritingFont; label: string }[] = [
  { value: "default", label: "Sans" },
  { value: "mono", label: "Mono" },
];

const SIZE_OPTIONS: { value: WritingSize; label: string }[] = [
  { value: "compact", label: "Compact" },
  { value: "default", label: "Regular" },
  { value: "large", label: "Large" },
];

/** Writing canvas rhythm: typeface, size and the browser's spell check. */
export function EditorPrefsSection() {
  const editor = useSettingsStore((state) => state.editor);
  const setEditor = useSettingsStore((state) => state.setEditor);

  return (
    <SettingsSection
      title="Editor Preferences"
      description="How the writing canvas looks and behaves. Applies to documents and quick notes."
      icon={<Type size={16} strokeWidth={2.25} />}
      footer="Regular keeps Panna’s responsive rhythm — a touch larger on wide screens."
    >
      <SettingRow
        label="Writing font"
        description="Sans is Panna’s friendly default; Mono uses Geist Mono for code-like writing."
      >
        <SegmentedControl
          label="Writing font"
          value={editor.writingFont}
          options={FONT_OPTIONS}
          onChange={(writingFont) => setEditor({ writingFont })}
        />
      </SettingRow>

      <SettingRow
        label="Text size"
        description="Compact fits more on screen; Large is easier on the eyes."
      >
        <SegmentedControl
          label="Text size"
          value={editor.writingSize}
          options={SIZE_OPTIONS}
          onChange={(writingSize) => setEditor({ writingSize })}
        />
      </SettingRow>

      <SettingRow
        label="Spell check"
        description="Asks the browser to underline misspelt words while you write."
      >
        <Toggle
          label="Spell check"
          checked={editor.spellCheck}
          onChange={(spellCheck) => setEditor({ spellCheck })}
        />
      </SettingRow>
    </SettingsSection>
  );
}

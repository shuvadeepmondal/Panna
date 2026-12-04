"use client";

import { Palette } from "lucide-react";
import { useSettingsStore } from "../../lib/settings-store";
import type { AccentPreference, ThemePreference } from "../../lib/settings-store";
import { cn } from "../../lib/utils";
import {
  AccentSwatch,
  SegmentedControl,
  SettingRow,
  SettingsSection,
} from "./primitives";

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

const ACCENTS: {
  value: AccentPreference;
  label: string;
  swatch: string;
}[] = [
  { value: "peach", label: "Peach", swatch: "bg-peach-400" },
  { value: "lavender", label: "Lavender", swatch: "bg-lavender-400" },
  { value: "mint", label: "Mint", swatch: "bg-mint-400" },
  { value: "butter", label: "Butter", swatch: "bg-butter-400" },
];

/** Theme (light/dark/system) and the brand accent behind every primary. */
export function AppearanceSection() {
  const theme = useSettingsStore((state) => state.theme);
  const accent = useSettingsStore((state) => state.accent);
  const setTheme = useSettingsStore((state) => state.setTheme);
  const setAccent = useSettingsStore((state) => state.setAccent);

  return (
    <SettingsSection
      title="Appearance"
      description="Light, dark or whatever your device is set to — plus the accent behind buttons and highlights."
      icon={<Palette size={16} strokeWidth={2.25} />}
    >
      <SettingRow
        label="Theme"
        description="System follows your device’s light or dark setting."
      >
        <SegmentedControl
          label="Theme"
          value={theme}
          options={THEME_OPTIONS}
          onChange={setTheme}
        />
      </SettingRow>

      <SettingRow
        label="Accent"
        description="Paper tints on notes and folders stay the same — only buttons and highlights change."
        stacked
      >
        <div
          role="radiogroup"
          aria-label="Accent colour"
          className="flex flex-wrap items-center gap-3 pt-1"
        >
          {ACCENTS.map((option) => (
            <div key={option.value} className="flex flex-col items-center gap-1.5">
              <AccentSwatch
                label={option.label}
                selected={accent === option.value}
                onSelect={() => setAccent(option.value)}
                swatchClassName={option.swatch}
              />
              <span
                className={cn(
                  "text-[11px] font-medium",
                  accent === option.value ? "text-ink" : "text-subtle",
                )}
              >
                {option.label}
              </span>
            </div>
          ))}
        </div>
      </SettingRow>
    </SettingsSection>
  );
}

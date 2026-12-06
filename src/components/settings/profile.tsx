"use client";

import { User } from "lucide-react";
import { useSettingsStore } from "../../lib/settings-store";
import { SettingRow, SettingsSection } from "./primitives";

/**
 * The one piece of identity Panna keeps: the name the home greeting
 * uses. It is a preference like any other — stored on this device only,
 * never synced, never asked for.
 */
export function ProfileSection() {
  const name = useSettingsStore((state) => state.name);
  const setName = useSettingsStore((state) => state.setName);

  return (
    <SettingsSection
      title="Profile"
      description="How Panna says hello when you come back."
      icon={<User size={16} strokeWidth={2.25} />}
    >
      <SettingRow
        label="Your name"
        description="Shown in your home greeting. Stays on this device."
        htmlFor="panna-profile-name"
      >
        <input
          id="panna-profile-name"
          type="text"
          className="input h-9 w-full text-sm sm:w-64"
          value={name}
          placeholder="e.g. Sumon"
          maxLength={40}
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
        />
      </SettingRow>
    </SettingsSection>
  );
}

import type { Metadata } from "next";
import { SettingsScreen } from "../../src/components/settings/settings-screen";

export const metadata: Metadata = {
  title: "Settings · Panna",
  description:
    "Appearance, editor preferences, sync, notifications, import and export, privacy and about Panna.",
};

export default function SettingsPage() {
  return <SettingsScreen />;
}
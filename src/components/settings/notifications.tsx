"use client";

import { useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { useSettingsStore } from "../../lib/settings-store";
import { SettingRow, SettingsSection, Toggle } from "./primitives";

/**
 * Two real notifications: the in-app "Back online" pill, and an
 * opt-in system notification when a sync attempt fails. The browser
 * decides whether system notifications are allowed — if it says no,
 * the toggle says so honestly and turns itself back off.
 */
export function NotificationsSection() {
  const notifications = useSettingsStore((state) => state.notifications);
  const setNotifications = useSettingsStore(
    (state) => state.setNotifications,
  );
  const [permissionNote, setPermissionNote] = useState<string | null>(null);

  const handleSyncFailures = async (next: boolean) => {
    if (!next) {
      setNotifications({ syncFailures: false });
      setPermissionNote(null);
      return;
    }

    if (typeof Notification === "undefined") {
      setPermissionNote(
        "This browser doesn’t support system notifications.",
      );
      return;
    }

    if (Notification.permission === "granted") {
      setNotifications({ syncFailures: true });
      setPermissionNote(null);
      return;
    }

    if (Notification.permission === "denied") {
      setPermissionNote(
        "Notifications are blocked for this site — allow them in your browser settings to turn this on.",
      );
      return;
    }

    const result = await Notification.requestPermission();
    if (result === "granted") {
      setNotifications({ syncFailures: true });
      setPermissionNote(null);
    } else {
      setPermissionNote(
        "Notifications weren’t allowed, so this stays off.",
      );
    }
  };

  const systemSupported = typeof Notification !== "undefined";

  return (
    <SettingsSection
      title="Notifications"
      description="Small, optional signals — never a stream of alerts."
      icon={<Bell size={16} strokeWidth={2.25} />}
      footer={
        permissionNote ??
        "Panna only notifies about connectivity and sync outcomes."
      }
    >
      <SettingRow
        label="Back online"
        description="A brief pill when the connection returns after you were offline."
      >
        <Toggle
          label="Back online notification"
          checked={notifications.backOnline}
          onChange={(backOnline) => setNotifications({ backOnline })}
        />
      </SettingRow>

      <SettingRow
        label="Sync failures"
        description="A system notification when a sync attempt couldn’t complete. Off by default."
      >
        <div className="flex items-center gap-2">
          {!systemSupported && (
            <BellOff
              size={14}
              aria-hidden="true"
              className="text-subtle"
            />
          )}
          <Toggle
            label="Sync failure notifications"
            checked={notifications.syncFailures && systemSupported}
            onChange={(next) => void handleSyncFailures(next)}
          />
        </div>
      </SettingRow>
    </SettingsSection>
  );
}

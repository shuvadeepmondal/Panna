import type { Metadata } from "next";
import { SettingsScreen } from "../../src/components/settings/settings-screen";
import {
  SETTINGS_DESCRIPTION,
  SETTINGS_TITLE,
  breadcrumbJsonLd,
  jsonLdScript,
  pageOpenGraph,
  pageTwitter,
} from "../../src/lib/seo";

export const metadata: Metadata = {
  title: SETTINGS_TITLE,
  description: SETTINGS_DESCRIPTION,
  alternates: {
    canonical: "/settings",
  },
  openGraph: pageOpenGraph(
    `${SETTINGS_TITLE} | Panna`,
    SETTINGS_DESCRIPTION,
    "/settings",
  ),
  twitter: pageTwitter(`${SETTINGS_TITLE} | Panna`, SETTINGS_DESCRIPTION),
};

export default function SettingsPage() {
  return (
    <>
      <script
        {...jsonLdScript([
          breadcrumbJsonLd([
            { name: "Panna", path: "/" },
            { name: SETTINGS_TITLE, path: "/settings" },
          ]),
        ])}
      />
      <SettingsScreen />
    </>
  );
}

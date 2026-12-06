import type { Metadata } from "next";
import { HomeDashboard } from "../src/components/home/home-dashboard";

export const metadata: Metadata = {
  title: "Home · Panna",
  description:
    "Your notebook at a glance: pick up a document, start a new one or jot a quick note.",
};

export default function Home() {
  return <HomeDashboard />;
}

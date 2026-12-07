import type { Metadata } from "next";
import { HomeDashboard } from "../src/components/home/home-dashboard";
import {
  HOME_DESCRIPTION,
  HOME_FAQ,
  HOME_TITLE,
  faqJsonLd,
  jsonLdScript,
  pageOpenGraph,
  pageTwitter,
} from "../src/lib/seo";

export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  description: HOME_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  openGraph: pageOpenGraph(HOME_TITLE, HOME_DESCRIPTION, "/"),
  twitter: pageTwitter(HOME_TITLE, HOME_DESCRIPTION),
};

export default function Home() {
  return (
    <>
      <script {...jsonLdScript([faqJsonLd(HOME_FAQ)])} />
      <HomeDashboard />
    </>
  );
}

import AnalyticsConsent from "@/components/analytics/AnalyticsConsent";
import FloatingDonate from
  "@/components/donations/FloatingDonate";

import type { Metadata } from "next";

import "@fontsource-variable/eb-garamond";
import "@fontsource-variable/eb-garamond/wght-italic.css";
import "@fontsource-variable/source-sans-3";

import "@/styles/design-tokens.css";
import "./globals.css";

import SiteHeader from
  "@/components/layout/SiteHeader";
import SiteFooter from
  "@/components/layout/SiteFooter";

import { institution } from "@/config/institution";
import { features } from "@/config/features";

export const metadata: Metadata = {
  metadataBase: new URL("https://bibliotecamexicana.org"),
  title: {
    default: institution.name,
    template: `%s | ${institution.name}`,
  },
  description: institution.subtitle,
  robots: {
    index: features.searchIndexing,
    follow: features.searchIndexing,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" data-scroll-behavior="smooth">
      <body>
        <SiteHeader />
        {children}
        <SiteFooter />
        <FloatingDonate />
        <AnalyticsConsent />
      </body>
    </html>
  );
}

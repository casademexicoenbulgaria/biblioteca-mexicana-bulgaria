import ShareLibrary from "@/components/sharing/ShareLibrary";
import AnalyticsConsent from "@/components/analytics/AnalyticsConsent";
import FloatingDonate from
  "@/components/donations/FloatingDonate";

import type { Metadata } from "next";
import { Suspense } from "react";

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
  openGraph: {
    type: "website",
    siteName: "Biblioteca Mexicana en Bulgaria",
    title: "Biblioteca Mexicana en Bulgaria",
    description:
      "Un monumento vivo de la literatura mexicana. Sé parte de este legado.",
    locale: "es_MX",
    images: [{
      url: "/sharing/biblioteca-social.jpg",
      width: 1200,
      height: 630,
      alt: "Biblioteca Mexicana en Bulgaria",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Biblioteca Mexicana en Bulgaria",
    description:
      "Un monumento vivo de la literatura mexicana.",
    images: ["/sharing/biblioteca-social.jpg"],
  },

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
        <ShareLibrary />
        <SiteFooter />
        <Suspense fallback={null}><FloatingDonate /></Suspense>
        <AnalyticsConsent />
      </body>
    </html>
  );
}

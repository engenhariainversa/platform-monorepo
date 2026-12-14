import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { ApolloWrapper } from "@repo/graphql/react";
import { THEME } from "@repo/ui/brand";
import { siteMetadata } from "../lib/presentation-meta";

// A function rather than a constant, so siteUrl() reads LANDING_URL when the
// metadata is generated instead of when the module is first imported.
export function generateMetadata(): Metadata {
  return siteMetadata();
}

export const viewport: Viewport = { themeColor: THEME.background };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className="dark">
      <body className="min-h-screen">
        <ApolloWrapper live>{children}</ApolloWrapper>
      </body>
    </html>
  );
}

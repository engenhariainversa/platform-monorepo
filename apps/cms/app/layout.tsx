import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "./globals.css";
import type { Metadata } from "next";
import { ApolloWrapper } from "@repo/graphql/react";

export const metadata: Metadata = {
  title: "Engenharia Inversa — CMS",
  description: "Painel administrativo da plataforma Engenharia Inversa",
  // The admin panel is never indexed (robots.ts also disallows everything).
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className="dark">
      <body className="bg-surface text-on-surface font-body min-h-screen">
        <ApolloWrapper tokenCookieName="cms_token" live>{children}</ApolloWrapper>
      </body>
    </html>
  );
}

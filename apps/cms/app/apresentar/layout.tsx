"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@repo/graphql/react";
import { ME } from "@repo/graphql";
import type { User } from "@repo/types";

// Same login check as the dashboard layout, without the sidebar: these pages
// are the slides themselves.
export default function PresentLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { error, loading } = useQuery<{ me: User }>(ME);

  useEffect(() => {
    // Signed out or session ended (the session cookie is HttpOnly, so the API decides).
    // Client-side and relative on purpose: a server redirect behind the proxy points at the
    // container's own host (docs/lessons/2026-12-18-next-middleware-redirect-host.md).
    if (error) router.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }, [error, router]);

  if (loading || error) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-surface-container-lowest">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }
  return <>{children}</>;
}

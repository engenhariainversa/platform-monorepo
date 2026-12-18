"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApolloClient } from "@repo/graphql/react";
import { Logo } from "@repo/ui/brand";
import { safeNext } from "../../lib/safe-next";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const client = useApolloClient();
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    identifier: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      // The CMS server keeps the tokens in HttpOnly cookies; the page never sees them.
      const res = await fetch("/api/session/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ identifier: form.identifier, password: form.password }),
      });
      const json = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setError(json.message ?? "Credenciais inválidas");
        return;
      }
      // Drop anything cached while signed out (a failed `me`).
      await client.clearStore();
      router.push(safeNext(searchParams.get("next")));
    } catch {
      setError("Credenciais inválidas");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center space-y-4 mb-8">
          <Logo variant="imagotipo-empilhado" className="h-24 w-auto mx-auto text-on-surface" />
          <h1 className="font-headline text-2xl font-bold text-on-surface">
            Entrar no CMS
          </h1>
          <p className="text-on-surface-variant text-sm">
            Use seu email ou username para acessar o painel.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm text-on-surface-variant mb-1 font-label">
              Email ou Username
            </label>
            <input
              type="text"
              value={form.identifier}
              onChange={(e) =>
                setForm({ ...form, identifier: e.target.value })
              }
              className="w-full bg-surface-container border border-outline-variant rounded-lg px-4 py-3 text-on-surface focus:ring-2 focus:ring-primary focus:outline-none"
              placeholder="admin@engenhariainversa.com"
              autoComplete="username"
            />
          </div>

          <div>
            <label className="block text-sm text-on-surface-variant mb-1 font-label">
              Senha
            </label>
            <input
              type="password"
              value={form.password}
              onChange={(e) =>
                setForm({ ...form, password: e.target.value })
              }
              className="w-full bg-surface-container border border-outline-variant rounded-lg px-4 py-3 text-on-surface focus:ring-2 focus:ring-primary focus:outline-none"
              placeholder="••••••••"
              autoComplete="current-password"
            />
          </div>

          {error && (
            <p className="text-error text-sm bg-error-container/20 px-4 py-2 rounded-lg">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !form.identifier || !form.password}
            className="w-full bg-primary text-on-primary font-bold py-3 rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </div>
    </div>
  );
}

// useSearchParams needs a suspense boundary to keep the route prerenderable.
export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

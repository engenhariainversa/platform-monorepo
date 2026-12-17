import { documentText } from "@repo/graphql";

type DocumentNode = Parameters<typeof documentText>[0];

/** The API as the landing's server sees it: the compose network first, the public URL otherwise. */
export function graphqlEndpoint(): string {
  const base = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "";
  const path = process.env.NEXT_PUBLIC_GRAPHQL_PATH ?? "/graphql";
  return `${base}${path}`;
}

/** Server-side GraphQL call that throws on any failure (network, HTTP, GraphQL error) and gives up after `timeoutMs`. */
export async function graphqlRequest<T>(document: DocumentNode, timeoutMs = 3_000): Promise<T> {
  const res = await fetch(graphqlEndpoint(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query: documentText(document) }),
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as { data?: T | null; errors?: { message: string }[] };
  if (json.errors?.length) throw new Error(json.errors[0]!.message);
  if (!json.data) throw new Error("empty response");
  return json.data;
}

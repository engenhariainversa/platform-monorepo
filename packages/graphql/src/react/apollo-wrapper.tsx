"use client";

import { useState, type ReactNode } from "react";
import { ApolloProvider } from "@apollo/client/react";
import { createApolloClient, GRAPHQL_URL } from "../client";

export type ApolloWrapperProps = {
  children: ReactNode;
  /** GraphQL endpoint override. Defaults to the shared `GRAPHQL_URL`. */
  uri?: string;
  /**
   * Same-origin proxy that holds the session (the CMS: `/api/graphql`). HTTP operations go there
   * and the proxy attaches the token from its HttpOnly cookie; the websocket still goes to `uri`,
   * opened with a realtime ticket minted through the proxy. Omit for public apps (the landing).
   */
  proxyUri?: string;
  /** Open a websocket for live sessions (subscriptions). Lazy: connects on first use. */
  live?: boolean;
};

/**
 * Shared Apollo provider for the frontends. Instantiates the client once (lazy
 * `useState` initializer) and exposes it via context so components can use the
 * `useQuery`/`useMutation` hooks.
 */
export function ApolloWrapper({
  children,
  uri = GRAPHQL_URL,
  proxyUri,
  live = false,
}: ApolloWrapperProps) {
  const [client] = useState(() =>
    createApolloClient({
      uri: proxyUri ?? uri,
      wsUri: uri,
      socketParams: proxyUri ? () => realtimeTicketParams(proxyUri) : undefined,
      live,
    }),
  );
  return <ApolloProvider client={client}>{children}</ApolloProvider>;
}

/** `{ ticket }` for the socket, or `{}` (anonymous viewer) when there is no session. */
async function realtimeTicketParams(proxyUri: string): Promise<Record<string, unknown>> {
  try {
    const res = await fetch(proxyUri, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "mutation RealtimeTicket { realtimeTicket }" }),
    });
    const json = (await res.json()) as { data?: { realtimeTicket?: string } | null };
    const ticket = json.data?.realtimeTicket;
    return ticket ? { ticket } : {};
  } catch {
    return {};
  }
}

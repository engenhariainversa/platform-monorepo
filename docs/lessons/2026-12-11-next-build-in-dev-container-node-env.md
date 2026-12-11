# `next build` no container de dev falha com `<Html> should not be imported outside of pages/_document`

## Sintoma

`docker compose -f docker-compose.dev.yml run --rm --no-deps landing sh -c "pnpm --filter landing build"`
compila, mas o prerender quebra em todas as páginas, inclusive `/404` e `/500`:

```
Error: <Html> should not be imported outside of pages/_document.
    at ... react-dom-server.browser.development.js ...
Error occurred prerendering page "/500".
> Export encountered errors on following paths: /_error: /404 /_error: /500 /page: / ...
```

## Causa

Os serviços do `docker-compose.dev.yml` exportam `NODE_ENV=development`. O `next build` com
`NODE_ENV` diferente de `production` carrega o React de desenvolvimento no prerender, e as
páginas internas de erro (Pages Router) quebram com essa mensagem enganosa. Não tem relação
com nenhum `<Html>` no código. As imagens de produção não têm o problema, porque não definem
`NODE_ENV=development`.

## Correção

Passar `NODE_ENV=production` ao rodar o build no container de dev:

```bash
docker compose -f docker-compose.dev.yml run --rm --no-deps -e NODE_ENV=production landing \
  sh -c "cd /app && pnpm --filter landing build && pnpm --filter cms build"
```

## Evidência

Com `-e NODE_ENV=production`, os dois builds terminam com `✓ Generating static pages` (21/21 no CMS).

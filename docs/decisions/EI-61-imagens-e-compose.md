# Decisões — EI-61

## 2026-12-14 — Imagens e compose (PR 3 do EI-57)

- **Portas dos apps em `127.0.0.1` e overlay de produção ficam para o PR 4 (EI-62).** Dependem de como o nginx do
  servidor alcança os apps (host ou rede Docker), que só se confere no servidor; a inspeção foi liberada para o
  PR de deploy.
- **Node 22, pnpm continua 9.0.0 (agora via `npm -g`).** O pnpm 10 bloqueia scripts de instalação por padrão
  (Prisma, SWC, esbuild precisariam de `onlyBuiltDependencies`) e muda o comportamento do lockfile; vai num PR
  próprio. `npm -g` em vez de corepack porque os runtimes rodam como `node` e o corepack guarda o pnpm no HOME
  de quem fez o build.
- **Schema GraphQL em memória em produção (`autoSchemaFile: true`).** Dev e testes continuam gravando
  `src/schema.gql` (versionado); a imagem roda como `node` e `/app` não é gravável.
- **Dono do volume de uploads trocado no deploy (`chown -R node:node`, idempotente).** Volume nomeado já existente
  mantém o dono root das imagens antigas; volume novo herda `node` da imagem.
- **Healthcheck dos apps Next em páginas que não dependem da API** (`/login` no CMS, `/uso-da-marca` na landing),
  para um backend fora do ar não derrubar a landing em cascata.

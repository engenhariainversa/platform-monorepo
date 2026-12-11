# `.dockerignore` sem `**/` deixa o `node_modules` aninhado do host entrar na imagem de dev

## Sintoma

`docker compose -f docker-compose.dev.yml up --build` derruba o backend logo após o seed:

```
> backend@0.0.0 dev /app/apps/backend
> nest start --watch
Error: Cannot find module '/app/apps/backend/node_modules/@nestjs/cli/bin/nest.js'
 ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL  backend@0.0.0 dev: `nest start --watch`
```

## Causa

O `.dockerignore` listava `node_modules`, `.next`, `dist` e `.turbo` sem `**/`. No Docker, esse
padrão só casa com a pasta na raiz do contexto. Havia `apps/*/node_modules` e
`packages/*/node_modules` no host, sobras de um `pnpm install` local, com symlinks para o
`.pnpm` do host (ex.: `@nestjs+cli@11.0.23_...`). O `COPY packages/` e o `COPY . .` do
`Dockerfile.dev` copiaram essas pastas por cima da instalação da imagem, e os symlinks
apontavam para versões que não existem no `.pnpm` da imagem. Em produção não acontece,
porque o runner faz um checkout limpo, sem `node_modules`.

## Correção

`.dockerignore`: `**/node_modules`, `**/.next`, `**/dist` e `**/.turbo`.

## Evidência

Depois da mudança, `docker compose -f docker-compose.dev.yml up --build -d` termina com
`Container platform-monorepo-backend-1 Healthy`.

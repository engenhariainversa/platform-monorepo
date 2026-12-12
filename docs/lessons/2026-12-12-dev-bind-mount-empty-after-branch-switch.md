# Pasta montada no container de dev aparece vazia depois de trocar de branch

## Sintoma

Com o `docker-compose.dev.yml` já rodando, `tsc` e `vitest` no container do landing falham
como se a pasta `lib/` não existisse:

```
error TS2307: Cannot find module '../../lib/presentation-meta' or its corresponding type declarations.
FAIL  app/apresentacoes/[slug]/og.png/route.test.ts
```

No host os arquivos estão lá, mas `ls /app/apps/landing/lib` dentro do container mostra
`total 0`. As outras pastas montadas (`app`, `components`) seguem normais.

## Causa

O container foi criado num branch, e a worktree passou por outros checkouts enquanto ele
rodava. A causa provável é que a pasta tenha sido removida e recriada no host durante a troca
de branch. O bind mount do Docker Desktop no macOS continua preso à pasta antiga, que agora
está vazia, e não acompanha a nova.

## Correção

Recriar o container para refazer os mounts:

```bash
docker compose -f docker-compose.dev.yml up -d --no-deps --force-recreate landing
```

## Evidência

Depois de recriar, `ls /app/apps/landing/lib` lista os arquivos e os testes do landing passam
(31/31).

# Testes do backend falham em lote depois de duas rodadas ao mesmo tempo

- **Sintoma:** `pnpm --filter backend test` passa a falhar com `Tests  8 failed | 166 passed (174)` (o número
  varia), com `TypeError: Cannot read properties of undefined (reading 'id')`,
  `PrismaClientKnownRequestError` e asserções de `viewerCount` erradas, e continua falhando nas rodadas seguintes.
- **Causa:** a suíte usa um banco só, `ei_test`, no mesmo Postgres do `DATABASE_URL`, e roda os arquivos em série
  justamente por isso. Uma rodada no container de dev (`run --rm backend pnpm --filter backend test`) e outra no
  host, ao mesmo tempo, apontam para o mesmo `ei_test` e apagam/criam dados uma da outra; o lixo fica no banco.
- **Correção:** `drop database ei_test` no Postgres de dev (o `global-setup` recria e migra) e rodar uma vez só:
  174/174.
- **Como evitar:** uma rodada de testes do backend por banco de cada vez; cada worktree com seu
  `POSTGRES_DEV_PORT` (regra no `CLAUDE.md`).
- **Evidência:** confirmado · EI-60.

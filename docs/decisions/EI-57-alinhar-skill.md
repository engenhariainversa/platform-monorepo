# Decisões — EI-57

## 2026-12-14 — Base do repo (PR 2, EI-60)

- **Prettier com `printWidth: 120` e aspas duplas, sem `format:check` como bloqueio por enquanto.** O repo não
  está formatado de um jeito só: com a config da skill (aspas simples) 328 arquivos mudariam; com a config mais
  próxima do estilo atual, 152. Formatar tudo agora conflitaria com os outros PRs do EI-57. A config entra para
  quem formatar o que tocou; a formatação geral é um PR próprio, quando não houver branch aberto.
- **ESLint continua no formato legado (`.eslintrc.json` + `next lint`).** A config flat da skill exige ESLint 9 e
  `eslint-config-next` 16, que pedem Next 15+. Vai junto com o card de upgrade do Next/React/Tailwind, assim
  como o lint do backend.
- **Scripts de migration adaptados ao Prisma 5.** `check-migrations.mjs` e `new-migration.mjs` vêm da skill, com
  o caminho do schema trocado de `prisma/` (pasta, Prisma ≥ 6.7) para `prisma/schema.prisma`. Voltam ao original
  quando o schema for para pasta (B10).
- **UTC do Postgres de produção fica para o PR 3.** Mudar o `command` do serviço `db` recria o container no
  deploy; vai junto com as outras mudanças do compose de produção. Aqui só o dev.
- **Lições antigas não são reescritas no formato novo.** O README aceita os dois; as novas usam o formato da skill.

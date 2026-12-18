# Decisões — EI-63

## 2026-12-18 — CI de PR (PR 5 do EI-57)

- **CI em runners do GitHub (`ubuntu-latest`), não no servidor.** A skill monta a CI em runners self-hosted
  separados do de deploy; aqui o repositório é público (minutos grátis), o servidor tem um único runner (que também
  faz o deploy) e um PR de fork rodaria código de terceiros na máquina de produção. Sem slice do systemd, store do
  pnpm em disco nem buildx persistente: o cache do `setup-node` basta.
- **Sem `affected.mjs`**: o build de tudo leva poucos minutos; build seletivo entra se a CI ficar lenta.
- **Teste do HTML servido** (`apps/landing/rendered/html.test.ts`) contra a landing standalone rodando com a API
  inalcançável, em vez do teste da skill que lê o HTML pré-renderizado: a home e `/uso-da-marca` são renderizadas
  por requisição (EI-65), então não há arquivo pré-renderizado.
- **Job `images` sem teste de vhost**: o nginx do host é configurado à mão (EI-62).
- **O job de testes sai do `deploy.yml` num PR seguinte**, depois que este e o #27 estiverem na `main` (os dois
  mexem no `deploy.yml`) e a proteção da `main` exigir `ci`.

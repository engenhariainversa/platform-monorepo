# Decisões — EI-64

## 2026-12-14 — Base do backend (PR 6a do EI-57)

- **PR 6 dividido: 6a (env, erros, request id, maxPayload, smoke de DI) e 6b (rate limit).** O rate limit por IP
  precisa que o SSR da landing repasse o IP real com segredo interno (sem isso, todo visitante anônimo cai no balde
  do container da landing), o que mexe na landing e no `.env` de produção.
- **Mensagens dos erros esperados continuam em português por enquanto.** A skill manda só o código e o front
  traduz; trocar exige o catálogo de traduções no CMS. Aqui entram o catálogo de códigos, a máscara de erro
  inesperado (`UNKNOWN` + `requestId`) e a regra de que erro esperado nunca é `throw new Error`. O catálogo fica
  no backend (`src/common/error-codes.ts`); vira pacote compartilhado quando o CMS for traduzir.
- **`STAFF_JWT_SECRET`, Google e `AUTH_GOOGLE_FAKE` já estão no schema do env, opcionais.** Os PRs de staff e de
  login os tornam obrigatórios; a regra "STAFF ≠ JWT" e "Google falso proibido em produção" já vale.
- **Sem `TZ=America/Sao_Paulo` no processo (a skill fixa).** O backend sempre rodou em UTC e o Postgres também;
  mudar o fuso do processo mudaria qualquer formatação local de data. Fica UTC até haver uma tela que precise.
- **Smoke de DI roda na suíte normal (com banco), sem config separada de testes unitários.** O AppModule compila sem
  consultar o banco; a separação faz sentido quando o CI de PR existir (PR 5).
- **`schema.spec` da skill não entrou:** os testes já sobem o app inteiro e geram o schema a cada rodada.

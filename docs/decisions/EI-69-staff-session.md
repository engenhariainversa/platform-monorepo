# Decisões — EI-69

## 2026-12-18 — Sessão do staff (PR 9 do EI-57)

- **Access de 10 min + refresh opaco rotativo por família, sessão de 12 h fixa** (`REALMS.staff`). Cada login abre
  uma família (`staff_refresh_tokens`, só o SHA-256); cada refresh troca o token na mesma família, sem estender o
  prazo. Apresentar de novo um token já trocado (reuso, ou duas trocas simultâneas) revoga a família inteira.
  Logout revoga a família; desativar um membro revoga todas as famílias dele. **Efeito para a equipe: entrar de novo
  uma vez por dia.**
- **Cookies HttpOnly no servidor do CMS, sem `@repo/session` como pacote.** A skill monta a sessão para páginas
  renderizadas no servidor (server components e server actions). O CMS roda as páginas no navegador (Apollo nos
  componentes client), então a adaptação é um **proxy same-origin**: `/api/graphql` e `/api/uploads` leem os cookies
  `ei_staff_access`/`ei_staff_refresh`, rotacionam em single-flight quando o access falta ou está para vencer, e
  repassam à API com o Bearer. Login, primeiro admin e logout são route handlers (`/api/session/*`). O JS da página
  nunca vê um token. Fica em `apps/cms/lib/session.ts`; vira pacote quando um segundo app precisar.
- **CSRF**: as rotas com cookie exigem `Sec-Fetch-Site: same-origin` (ou, sem esse header, `Origin` igual ao host),
  além de `SameSite=Lax`.
- **Sem middleware de redirect.** No Next 14 o middleware não aceita `Location` relativo e o `req.nextUrl` aponta
  para o host do container atrás do proxy (`docs/lessons/2026-12-18-next-middleware-redirect-host.md`). Os layouts
  mandam para `/login?next=...` no cliente quando `me` falha; `safeNext` filtra o `next`.
- **Websocket com ticket de 60 s** (`realtimeTicket`, `kind: realtime`), pedido pelo proxy a cada (re)conexão. O
  servidor guarda o id do membro na sessão do socket e a strategy relê o membro a cada operação: desativar derruba o
  apresentador na hora. O ticket não abre o HTTP (as guards só aceitam `kind: session`).
- **Limites por socket da skill (vida máxima, sockets por usuário)**: não entram aqui; o limite por IP e o
  `maxPayload` já existem, e a releitura por operação cobre a revogação.
- **IP real no rate limit**: as chamadas do CMS chegam à API pelo IP do container do CMS. Ainda não há rate limit
  HTTP; o EI-64 6b repassa o IP com `INTERNAL_PROXY_SECRET`.

# EI-57 — Divergências entre platform-monorepo (origin/main 1c4e069) e deploy-kit 1.7.0 (2c23b6a), revisto para a 1.8.0

Auditoria só de leitura, worktree `platform-monorepo-alinhar-skill`, branch `feat/alinhar-skill`.
Prioridade conforme `project-baseline/references/checklist.md` (P0 quebra produção/perde dado, P1 padrão do kit, P2 melhoria).
Esforço: S (horas), M (1 dia), L (vários dias).

## A. Segurança

Sete achados de segurança no backend (autorização de mutations, upload, IP do cliente, rate limit, segredo de
fallback, tamanho de frame do WebSocket), quatro deles P0. Os detalhes não ficam neste arquivo porque o
repositório é público. Os quatro P0 e o segredo de fallback (A6) foram corrigidos no PR #22 (EI-59) e conferidos
em produção em 2026-12-14. Rate limit (A5) e `maxPayload` (A7), P1, ficam no PR 6; portas dos apps só em
`127.0.0.1`, no PR 3.

## B. Monorepo, Docker e banco (monorepo-setup, nextjs-docker-bootstrap)

| # | Skill espera | Repo faz | Arquivos | P | Esf. |
|---|---|---|---|---|---|
| B1 | Backend **não** migra no boot; migration é passo do deploy em `run --rm` antes do `up` | CMD = `migrate deploy && seed && node` (migration quebrada → restart loop com o site fora) | Dockerfile:51, deploy.yml, CLAUDE.md | P0 | S |
| B2 | Healthcheck em **todos** os serviços; backend com `/health` HTTP | Backend: só TCP connect; cms/landing sem healthcheck; não há `/health` | docker-compose.yml, apps/backend/src/main.ts | P0 | S |
| B3 | Overlay `docker-compose.prod.yml`: `name` fixo, `container_name`, rede `proxy`, `ports: !reset []`; portas da base em `127.0.0.1:` | Sem overlay; nome do projeto vem da pasta | docker-compose.yml, novo docker-compose.prod.yml | P1 | S (+servidor) |
| B4 | Check de migrations na CI (`check-migrations.mjs`, `db:migrate:lint`, `db:migrate:new`) | Não existe | packages/database/scripts/, package.json | P0 | S |
| B5 | `NEXT_PUBLIC_*` como ARG sem default + `test -n`; `NODE_ENV=production` explícito; `GIT_SHA`/`BUILD_TIME` | ARG com default `localhost:4050`; sem `test -n`, NODE_ENV e versão; `@repo/ui build 2>/dev/null \|\| true` engole erro | Dockerfile | P1 | S |
| B6 | Next `output: standalone` + `outputFileTracingRoot`; runtime copia só standalone/static/public; `USER node` | Runtime copia `node_modules` inteiro, `npx next start` como root | Dockerfile, apps/*/next.config.js | P1/P2 | M |
| B7 | Postgres em UTC (dev, CI, prod); porta de dev por `POSTGRES_DEV_PORT` (um banco por worktree) | Sem `timezone=UTC`; porta fixa 5433 | docker-compose*.yml, .env.example | P1 | S |
| B8 | Dev com `docker/dev-entrypoint.sh` (install → build → generate → migrate → seed → cmd substituível) | `command: sh -c "..."` longo | docker-compose.dev.yml, novo docker/dev-entrypoint.sh | P2 | S |
| B9 | Turbo: `typecheck` com `^build`, `test` com `^build`, `env` com `NEXT_PUBLIC_*`/`GIT_SHA`; scripts `typecheck`, `format:check` na raiz | Não há task `typecheck` em nenhum pacote; `test` depende de builds nomeados; backend sem `lint` | turbo.json, package.json, apps/*/package.json | P1 | S |
| B10 | Schema Prisma em pasta (`prisma/models/<dominio>.prisma`, Prisma ≥ 6.7) | `schema.prisma` único de 285 linhas; Prisma 5.14 | packages/database | P1 | M (upgrade Prisma 5→6) |
| B11 | Node 22, pnpm 10 via `npm -g` | Node 20, pnpm 9.0.0 via corepack | Dockerfile, Dockerfile.dev, package.json | P2 | S |
| B12 | `.prettierrc.json` real; ESLint flat (`@repo/eslint-config/next`), `eslint` nos devDeps, lint na CI | Sem prettierrc; `.eslintrc.json` legado com `next lint`; eslint só como peer | raiz, apps/*, packages/eslint-config | P2 | S |
| B13 | `.env.example` com toda variável, comentada, por bloco | Faltam `CORS_ORIGINS`, `LANDING_URL`, `API_INTERNAL_URL`, `UPLOADS_DIR`, `NEXT_PUBLIC_LANDING_URL`; CORS fixo no compose | .env.example, docker-compose.yml | P1 | S |

## C. Processo do agente (monorepo-setup assets/root)

| # | Skill espera | Repo faz | Arquivos | P | Esf. |
|---|---|---|---|---|---|
| C1 | CLAUDE.md com "Processo" (spec → plano → produção, parar só em decisão de produto nova/bloqueio, deploy quebrado é trabalho do agente, usar o que a máquina tem), regras de migration (nunca nome/horário à mão, aditivas), build/testes, trabalho em paralelo | Tem as regras da casa, mas não tem Processo, Trabalho em paralelo nem as regras de migration/testes da 1.6/1.7 | CLAUDE.md | P1 | S |
| C2 | `docs/decisions/README.md` + um arquivo por card | Não existe (há specs/plans em docs/superpowers) | docs/decisions/ | P1 | S |
| C3 | Lições com Sintoma/Causa/Correção/**Como evitar**/Evidência (lista com marcador) | Formato antigo sem "Como evitar" | docs/lessons/README.md | P2 | S |

## D. Deploy (github-selfhosted-deploy)

| # | Skill espera | Repo faz | Arquivos | P | Esf. | Onde |
|---|---|---|---|---|---|---|
| D1 | `.env` gerado/completado no servidor por `deploy/ensure-env.sh` idempotente; segredo não passa pelo GitHub; `env`/`COMPOSE` no job | `printf > /opt/engenhariainversa/.env` a partir de 7 GitHub Secrets a cada deploy (o arquivo já fica fora do checkout, com 600) | deploy.yml, deploy/ensure-env.sh, .env.example, CLAUDE.md | P0 | M | repo + servidor (reaproveitar o .env atual) |
| D2 | `pg_dump -Fc` antes da migration, mantendo os últimos 10 | Nenhum backup | deploy.yml | P1 | S | repo |
| D3 | Build → backup → migration `run --rm` → `up -d --wait` → health de dentro (`/health`) e pelo proxy (`-H Host:`) → smoke | `up --build -d` direto e polling do health do backend | deploy.yml, deploy/smoke.sh | P0 | M | repo |
| D4 | Rollback automático para `:previous` + `workflow_dispatch` com `force_healthcheck_failure` | Em falha só imprime log e sai 1 | deploy.yml | P0 | M | repo |
| D5 | Testes fora do deploy (na CI de PR); runner `deploy` separado | Testes rodam no deploy, depois do merge, no mesmo runner; Postgres de teste na porta fixa 55432 | deploy.yml | P1 | S | repo |

## E. CI (github-selfhosted-deploy assets/ci.yml)

| # | Skill espera | Repo faz | P | Esf. | Onde |
|---|---|---|---|---|---|
| E1 | `ci.yml` em `pull_request`: checks (lint, typecheck, migrations, manifests no Dockerfile), testes, builds, job `images` (imagens de produção + banco vazio + `up --wait`), agregador `ci` com `if: always()`, sem `paths` | Não há CI de PR | P0 | M | repo |
| E2 | `ci` como check obrigatório na `main` | `main` sem proteção; ruleset "main" desligado | P0 | S | GitHub (precisa do OK) |
| E3 | Runners `<app>-ci` separados do `deploy`, systemd slice, `--cgroup-parent`; Postgres de serviço em porta aleatória; store pnpm local, `TURBO_CACHE_DIR`; actionlint | Um runner só, labels genéricos | P1/P2 | M | servidor + repo |

## F. Proxy, túnel e Cloudflare (docker-nginx-cloudflare-proxy, cloudflare-tunnel-hostnames)

| # | Skill espera | Repo faz | P | Esf. | Onde |
|---|---|---|---|---|---|
| F1 | Vhost versionado em `deploy/nginx/*.conf`, instalado pelo deploy (`cmp` → `nginx -t` → reload, restaura se falhar), testado na CI num nginx real | nginx configurado à mão; roteiro em docs/infra/websockets.md | P0 | M | repo + inventário do servidor |
| F2 | Upstream por variável + `resolver 127.0.0.11` (nome do container) | Não verificável no repo (provável `127.0.0.1:405x`) | P0 | S | idem |
| F3 | Hostname novo por script idempotente (`cf-check.sh`, `cf-tunnel-add.sh`, `cf-dns.sh`), token em `cloudflare.env` | Nada versionado | P2 | S | servidor/painel |

## G. Backend: resto da base (nestjs-api-baseline)

| # | Skill espera | Repo faz | P | Esf. |
|---|---|---|---|---|
| G1 | Refresh token opaco com rotação por família, access de 15 min, sessão do Next em cookie HttpOnly com rotação single-flight | JWT de 7 dias sem refresh; token em cookie gravado por `document.cookie`, legível por JS (atenuante: o usuário é recarregado a cada request) | P0 | L |
| G2 | Catálogo de códigos de erro, `formatError` mascarando o inesperado, `X-Request-Id` | Frases em português na API; erro do Prisma sai cru | P1 | M/L |
| G3 | Env validado com zod no boot | `process.env` espalhado; URL de produção como default em presenter-links.service.ts:24 | P1 | S/M |
| G4 | Smoke de DI e de schema GraphQL **sem banco** | O smoke exige Postgres | P1 | S |
| G5 | Auditoria de ações sensíveis | Não há | P2 | M |
| G6 | Detalhes das chaves de API (escopos, last4, limite, `lastUsedAt` fora do caminho) e corrida no `setupAdmin` | Essencial atendido (sha256, uma exibição, revogação) | P2 | S/M |

## H. Web: design system e shell (web-design-system, spa-app-shell) — sobrepõe o rebrand EI-58

| # | Skill espera | Repo faz | P (checklist) | Esf. |
|---|---|---|---|---|
| H1 | Versões: Next ≥15.5, React 19, Tailwind v4 (piso de todos os assets) | Next 14.2.3 (também atrás em patches de segurança da 14.2.x), React 18, Tailwind 3.4 | — | L |
| H2 | `packages/brand` com tokens semânticos → `theme.css` gerado, teste de paridade e contraste AA | Paleta M3 em hex em packages/ui/tailwind.config.ts | P0 | L |
| H3 | Nenhuma cor solta + teste `no-loose-colors` | `bg-blue-600`, `text-white`, rgba/hex em globals.css, slides/code-theme | P0 | M |
| H4 | Fontes locais | `@import` do Google Fonts no CSS dos dois apps (o build não quebra, mas o IP do visitante vai para o Google, com FOUT) | P0 (espírito) | S/M |
| H5 | shadcn/Radix em packages/ui; sem `<select>`, `confirm()`, `alert()` | Componentes próprios; selects nativos e confirm/alert no CMS | P1 | L |
| H6 | Tema por cookie: claro, escuro e sistema | Só escuro (`className="dark"` fixo) | P1 | M |
| H7 | AppShell compartilhado (sidebar recolhível, cookie, Ctrl/Cmd+B, Sheet no mobile, topbar com breadcrumb, PageBar com teste, perfil no rodapé, nav como dado) | Layout client-side próprio, `<aside w-64>` fixo, nav com emoji, 16 `<h1>` soltos, auth só no cliente | P0/P1 | L |
| H8 | `docs/brand.md`, direção visual, catálogo `/dev/components` | Não existe; sombras, gradientes, emoji | P2 | M |

## I. Landing: SEO (nextjs-seo-i18n, store-assets web)

| # | Skill espera | Repo faz | P | Esf. |
|---|---|---|---|---|
| I1 | `robots.ts` + sitemap com `lastmod` real (decks públicos) | Nenhum | P1 | S/M |
| I2 | Canonical, `metadataBase`, OG/Twitter da home, JSON-LD num `@graph`; `noindex` no CMS e na página de impressão | Só nos decks (bem feito); home sem canonical/OG; `/print` duplica conteúdo | P1 | M |
| I3 | Texto principal e um `<h1>` no HTML do servidor; "última resposta boa" quando a API cai | Home inteira em `"use client"` + `useQuery` (o primeiro HTML é um skeleton); deck vira 500 se a API cai | P1 | M/L |
| I4 | `llms.txt`; `icon.svg`, `apple-icon`, `opengraph-image` da home | Não há (nem favicon) | P2 | S |

## N/A (com evidência)

- Subdomínio m., app mobile, publicação nas lojas e assets das lojas: não há app mobile.
- App desktop: não há.
- Jobs, filas e webhooks (seção 13): não há fila, cron, webhook nem fetch de saída. Opcional P2: Idempotency-Key no `createPresentation` da API de agentes.
- IA e MCP (seção 15): não há LLM. Se o MCP vier, pede escopos, rate limit e auditoria.
- Códigos de uso único, safeNext, segredos cifrados e e-mail: o produto não tem esses fluxos (com a 1.8.0, código por e-mail e e-mail passam a valer: J6).
- Analytics com consentimento: não há analytics.
- i18n: o site tem um idioma só.

## Já atendido

- Push na `main` publica, com `concurrency` sem cancelar; `.env` fora do checkout com 600; drift check depois do deploy; build antes de recriar.
- Todo `apps/*/package.json` está no stage `deps`, no Dockerfile e no Dockerfile.dev.
- `${VAR:?}` no compose de produção; `db push` desabilitado; uploads em volume nomeado com `UPLOADS_DIR`.
- SSR da landing pela rede do compose (`API_INTERNAL_URL`).
- Subscriptions graphql-ws no mesmo `/graphql`, com token em `connectionParams` revalidado por operação, Origin checado, filtro por assinante e PubSub em memória documentado.
- Chaves de API e links de apresentador só como sha256, exibidos uma vez, revogáveis (a revogação fecha os sockets).
- Vitest com SWC, banco `_test` forçado; seed só com dados de produção; nenhuma resposta 502/504.
- OG por deck, versionado por `updatedAt`, com teste; card fixo com `noindex` para deck privado (o repo está à frente da skill aqui).
- Lições em `docs/lessons/`, um arquivo cada.

## Erros e lacunas da própria skill (para o projeto skills)

Graves:
1. **ci.yml com `on: pull_request` em runner self-hosted sem ressalva para repo público.** Este repo é público e o runner é a máquina de produção. Falta a guarda de PR de fork: `head.repo.full_name == github.repository`, aprovação para todo colaborador externo, ou fork em `ubuntu-latest`. O checklist não tem linha para isso.
2. **Contradição sobre onde a migration roda.** O comentário do job `images` no `ci.yml` diz que o CMD da imagem migra; o Dockerfile da monorepo-setup diz que não. Seguindo o template, o job `images` sobe o backend num banco sem schema.
3. **O compose de dev da monorepo-setup monta `./packages/database` inteiro.** Isso contradiz a regra da própria skill ("só pastas de código") e a lição deste repo (`docs/lessons/2026-10-01-dev-database-mount-hides-prisma.md`): esconde o `node_modules`/`prisma` da imagem. Com o `pnpm install` do entrypoint "funciona", mas escreve `node_modules` no host.
4. **Duas bases de auth incompatíveis.** O template backend da monorepo-setup (passport-jwt, sem `kind`, `JWT_SECRET as string`, sem `trust proxy`, sem `formatError`, sem `SocketLimits` no código) diverge do que a nestjs-api-baseline exige.
5. **`formatError` do Apollo não roda no graphql-ws.** O mascaramento prometido não cobre o socket (este repo já tem a lição em `docs/lessons/2026-10-05-graphql-ws-errors-lack-extension-codes.md`). O `AppThrottlerGuard` também assume que o socket só leva subscription, e aqui há mutations pelo WS.
6. **`ensure-env.sh` não protege `pgdata` existente.** Gera um `POSTGRES_PASSWORD` novo se o `.env` sumir, o que tranca o banco. Também não há roteiro de migração de "GitHub Secrets" para "gerado no servidor", que é exatamente o caso deste repo.

Demais:
7. Blue-green recomendado para WebSocket, sem a ressalva de estado em memória numa instância só (as cores dividem as sessões; a troca derruba os sockets do mesmo jeito).
8. Templates `deploy.yml`/`ci.yml` com `api`/`web` e portas 4000/3000, contra `backend`/`cms`/`landing` e 4050-4052 da monorepo-setup. `API_INTERNAL_URL` com `/graphql` na monorepo-setup e sem path (porta 4000) na nextjs-seo-i18n.
9. Sem guia para o caso sem check obrigatório: o deploy não espera a CI da `main`.
10. `site.conf.template` com `proxy_read_timeout 300s` e sem `proxy_send_timeout` nem nota do idle de ~100 s da Cloudflare (o `docs/infra/websockets.md` do repo é mais completo). `assets/proxy/nginx/snippets/proxy.conf` usa `$remote_addr`, contra `$http_cf_connecting_ip` no SKILL.md.
11. O health pelo proxy local pressupõe nginx publicando :80 no host, sem dizer.
12. O checklist deixa de fora premissas das próprias skills: `name:` fixo, app sem porta publicada (e o risco de confiar em `CF-Connecting-IP` com a porta aberta), seed/migration fora do CMD, backup periódico fora da máquina.
13. Detecção de fontes: o checklist só procura `next/font/google`; `@import url(fonts.googleapis.com)` passa batido.
14. Piso de versão (Next ≥15.5, React 19, Tailwind v4) sem caminho de migração para projeto em Next 14/TW3.
15. `src/` ou não: o nextjs-docker-bootstrap faz scaffold com `--src-dir`; o checklist e as outras skills assumem `apps/<app>/app/`; o grep de `instrumentation.ts` só olha `src/`.
16. Tema triplo obrigatório, sem variante para marca de tema único.
17. spa-app-shell assume sessão lida no servidor; não há caminho para painel com auth no cliente, nem para rotas fora do shell (apresentador em tela cheia, impressão).
18. P0 inflado nas linhas de tokens, cor solta, AppShell e PageBar, que não "quebram produção nem perdem dado".
19. i18n (14.5) sem "quando multi-idioma"; não há detecção para home com dados só no cliente.
20. `web-design-system/assets/packages/brand/package.json` exporta `./logo.svg`, que não vem nos assets.
21. Layout do seo-i18n (estático) contra o layout do web-design-system (lê cookie, dinâmico), sem asset de layout de landing que concilie os dois.
22. Convenções de teste contraditórias entre nestjs-api-baseline (`*.spec.ts`, `DATABASE_URL_TEST`) e monorepo-setup (`*.test.ts`, `<db>_test` derivado); `testing.md` cita um `emit-schema` que a monorepo-setup não tem.
23. `env.ts` da baseline: `loadEnvFile` relativo ao cwd; exige `CODE_PEPPER`/`SECRETS_ENCRYPTION_KEYS` mesmo sem os fluxos; `TZ=America/Sao_Paulo` contra a regra de UTC.
24. Permissões supõem a matriz no código; não cobrem papéis editáveis no banco (o teste "toda mutation tem guard" deveria valer independente disso).
25. Login por senha, lockout e bootstrap do primeiro admin não são cobertos.
26. Limites de socket pensados para usuário logado; não cobrem plateia anônima atrás de NAT (o repo inventou o teto por IP).
27. Upload proíbe SVG sem dar alternativa segura (sanitizar ou servir como attachment com CSP sandbox).
28. Card OG de conteúdo privado ou não listado não está na seo-i18n; o padrão do repo (`docs/infra/share-cards.md`) poderia entrar.

## Plano (PRs pequenos, todos com referência a EI-57)

Revisto em 2026-12-14 contra a deploy-kit 1.8.0 (seção J). Ordem de execução: 1 → 2 → 3 → 6 → 7 → 5 → 8 → 9,
com a paleta clara antes do PR de tema, e 4, 10 e 11 quando os pré-requisitos estiverem prontos.

1. **Segurança** (EI-59): feito, PR #22.
2. **Base do repo** (EI-60): CLAUDE.md (Processo, Trabalho em paralelo, migrations, build/testes), `docs/decisions/`,
   formato das lições, task `typecheck` no turbo, Prettier, Postgres de dev em UTC e porta por worktree,
   `.env.example` completo, `docker/dev-entrypoint.sh`, `check-migrations.mjs` (B4, B7-B9, B12-B13, C1-C3).
3. **Imagens e compose** (EI-61): `/health`, healthcheck em todos os serviços, migration/seed fora do CMD,
   `NEXT_PUBLIC_*` obrigatórias no build, `NODE_ENV`, `GIT_SHA`/`BUILD_TIME`, standalone, `USER node`, overlay de
   produção sem portas públicas, Postgres de produção em UTC (B1-B3, B5-B6, B11).
4. **Deploy** (EI-62): backup, migration em container avulso antes do `up`, `--wait`, health de dentro e pelo
   proxy, smoke, rollback para `:previous`, `.env` gerado no servidor reaproveitando o atual (D1-D5).
5. **CI de PR** (EI-63): `ci.yml` só para PRs do próprio repo, job `images`, agregador `ci` (E1, E3 na parte do
   repo); depois, proteção da `main` exigindo `ci` (E2).
6. **Backend** (EI-64): env com zod já no formato 1.8.0, rate limit, `maxPayload`, catálogo de erros/`formatError`/
   `X-Request-Id`, smoke sem banco (G2-G4, A5, A7).
7. **Landing** (EI-65): robots/sitemap, metadata da home, JSON-LD, `noindex` no CMS e no `/print`, conteúdo da home
   no HTML do servidor, última resposta boa, fontes locais, ícones, `llms.txt` (I1-I4, H4).
8. **Staff como população própria** (EI-68): J1, J2, J5.
9. **Sessão do staff** (EI-69): J3 (e G1).
10. **Login com Google + código por e-mail** (EI-70): J4, J6. Precisa do client OAuth e do provedor de e-mail.
11. **CMS como app do staff** (EI-71): J7.
12. **Paleta clara da marca**: tokens claros derivados da marca com contraste AA, mostrados em `/uso-da-marca`;
    vem antes do PR de tema (J8, card de design system).

## Cards sugeridos (fora do EI-57, grandes)

- Upgrade para Next 15/16, React 19 e Tailwind v4 (H1).
- Design system: `packages/brand`, shadcn, cores soltas, tema, catálogo, e o shell do CMS com PageBar
  (H2-H3, H5-H8; depende do EI-58 e do upgrade).
- Vhost versionado e instalado pelo deploy, runners separados com slice, scripts da Cloudflare (F1-F3, E3;
  precisa do servidor).
- Prisma 6 e schema em pasta (B10).

## J. deploy-kit 1.8.0 (comparada em 2026-12-14, main 167af6a)

A 1.8.0 separa a população do produto (`app`) da equipe (`staff`) e troca o login padrão por Google + código por
e-mail. Este sistema só tem a população staff: todo `User` é usuário do CMS e não há login de produto.

| # | Skill espera | Repo faz | P | Esf. |
|---|---|---|---|---|
| J1 | `StaffUser` próprio, `STAFF_JWT_SECRET` (diferente do do app), `aud: staff`, `StaffGuard` relendo o membro a cada request | Um `User` com papéis; JWT de 7 dias sem `aud`; guard confia no token | P0 | M |
| J2 | `STAFF_PERMISSIONS` + `@StaffCan` em toda mutation, `realm.spec` provando o isolamento | Permissão por papel em toda mutation (PR #22), sem separação de populações | P0 | S/M |
| J3 | Access de 10 min, sessão de 12 h, refresh opaco por família, cookies HttpOnly `<app>_staff_*`, ticket de 60 s para o websocket | Ver G1 | P0 | L |
| J4 | Google verificado no servidor (PKCE S256 + state + nonce), vínculo por `sub` só com `email_verified` | E-mail e senha | P0 | M |
| J5 | Staff só por convite, primeiro admin por `STAFF_BOOTSTRAP_EMAILS`, último admin protegido, ninguém muda o próprio papel | `/setup` cria o primeiro usuário; sem proteção do último admin | P1 | S/M |
| J6 | Código por e-mail depois do Google (sempre para staff): challenge, 5 tentativas, teto por hora; Google falso (`AUTH_GOOGLE_FAKE`) só fora de produção | Sem MFA; o sistema não envia e-mail | P0 | M |
| J7 | CMS como app do staff: login só Google + código, sem cadastro, `/sem-acesso`, menu filtrado por `staffMe.permissions` | Login por senha, menu fixo | P0 | S/M |
| J8 | Tema escuro padrão, com claro e sistema no menu de perfil | Só escuro (`className="dark"`) | P1 | M (paleta clara + tema) |

Mobile (Google nativo, tela de MFA) não se aplica: não há app mobile.

## Perguntas abertas (para o Pedro)

Respondidas em 2026-12-14: segurança saiu primeiro (PR #22); EI-57 cobre os PRs 1-11 com os itens grandes
restantes em cards próprios; pode inspecionar o servidor no PR 4; proteção da `main` exigindo `ci` depois do PR 5;
tema escuro padrão com paleta clara derivada da marca (com contraste AA, também na página `/uso-da-marca`);
e-mail dos códigos pelo mesmo provedor do termhub.

Perguntas originais:

1. O PR 1 (segurança) pode sair antes de qualquer outra coisa, já que as falhas estão em produção hoje?
2. O EI-57 fica nos PRs 1-7, com os itens grandes virando cards separados?
3. Posso inspecionar o servidor de produção (nginx, `.env` atual) ao chegar no PR 4?
4. Depois do `ci.yml`, posso ligar a proteção da `main` exigindo o check `ci`?
5. A marca é só escura? A skill exige claro, escuro e sistema. Se for só escura, vira decisão em
   `docs/decisions/` e lacuna da skill.

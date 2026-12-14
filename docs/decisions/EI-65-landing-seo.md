# Decisões — EI-65

## 2026-12-14 — SEO da landing (PR 7 do EI-57)

- **Decks públicos fora do sitemap e do `llms.txt` por enquanto.** Hoje um deck público só é achado por quem tem o
  link; listar todos tornaria cada deck público descobrível por buscadores e IAs. Pergunta aberta para o Pedro:
  listar todos, nenhum, ou só os marcados para isso (um campo novo no deck).
- **Home e `/uso-da-marca` renderizadas por requisição (`force-dynamic`), não ISR.** O build da imagem não alcança a
  API, então uma página ISR sairia do build com o texto de reserva e o primeiro visitante depois de cada deploy veria
  a home sem live e episódios. Por requisição, com a API na rede do compose, o custo é uma consulta por visita (a
  mesma que o navegador já fazia). Queda da API: última resposta boa do processo (`lib/last-good.ts`), senão o texto
  de reserva; nunca 500. Tempo máximo de espera pela API: 3 s.
- **Sem i18n, RSS, draft mode nem revalidação sob demanda** da skill: a landing é um idioma só, sem blog, e o
  conteúdo vem a cada requisição.
- **Nada de `disallow` para o controle do apresentador nem para `/print`.** Essas páginas já têm `noindex`; um
  `disallow` também esconderia o card de compartilhamento de bots de prévia que obedecem o robots.txt.
- **JetBrains Mono pelo `@fontsource`** (OFL, empacotado no build) nos dois apps, no lugar do `@import` do Google
  Fonts: nenhuma requisição do visitante vai para o Google.
- **`robots.txt` por requisição** (`noStore()`): rota de metadata do Next 14 ignora `dynamic = "force-dynamic"` e
  congelaria o host do build.
- **Teste do HTML pré-renderizado da skill (`test:rendered`) fica para o PR do CI (EI-63)**, que é onde roda o
  `next build`. Neste PR a conferência foi manual (descrita no PR).

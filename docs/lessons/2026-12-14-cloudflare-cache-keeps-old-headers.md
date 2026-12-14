# Cloudflare continua servindo cabeçalhos antigos depois do deploy

- **Sintoma:** depois de um deploy que acrescenta cabeçalhos a `/uploads/*` (ex.: `X-Content-Type-Options`,
  `Content-Security-Policy`), `curl -sI https://api.<domínio>/uploads/<arquivo>` responde `200` **sem** os
  cabeçalhos novos e com `cf-cache-status: REVALIDATED`. A mesma URL com `?cb=<aleatório>` traz os cabeçalhos
  (`cf-cache-status: MISS`).
- **Causa:** a resposta tem `Cache-Control: public, max-age=14400`, então o Cloudflare guarda a cópia. Ao
  revalidar com a origem (304), ele mantém os cabeçalhos que já tinha guardado; a mudança de cabeçalho nunca
  chega à cópia em cache.
- **Correção:** conferir a origem com cache-bust (`?cb=$RANDOM`) e purgar o prefixo no Cloudflare
  (Caching → Purge Cache → por prefixo ou URL, ou a API `purge_cache`).
- **Como evitar:** deploy que muda cabeçalhos de rotas em cache inclui a purga no roteiro de conferência; ao
  conferir cabeçalhos em produção, compare sempre com e sem cache-bust.
- **Evidência:** observado · EI-57 / EI-59 · PR #22.

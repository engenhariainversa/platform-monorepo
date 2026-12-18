# Middleware do Next 14 não redireciona para o host público

- **Sintoma:** `TypeError: Invalid URL` com `code: 'ERR_INVALID_URL'` e `input: '/login?next=...'` no
  `middleware.js` ao devolver `Location` relativo; trocando por `NextResponse.redirect(new URL(..., req.nextUrl))`,
  o redirect vai para o host do próprio servidor (`http://localhost:4051/login`, no container `0.0.0.0:4051`)
  mesmo com `Host: cms.engenhariainversa.com.br` e `X-Forwarded-Proto: https` na requisição.
- **Causa:** no Next 14.2 o middleware valida o `Location` como URL absoluta, e o `req.nextUrl` usa o host em que
  o servidor escuta, não o `Host` que o proxy repassou.
- **Correção:** o CMS não redireciona no middleware. Os layouts (`app/dashboard/layout.tsx`,
  `app/apresentar/layout.tsx`) mandam para `/login?next=...` no cliente, com caminho relativo, quando `me` falha.
- **Como evitar:** atrás do proxy, nenhum redirect de servidor monta URL a partir da requisição. Em route handler
  use `Location` relativo; em middleware, não redirecione (ou monte a URL de uma variável com a origem pública).
  Teste com `curl -H "Host: <host público>" localhost:<porta>/<rota>` e confira o `redirect_url`.
- **Evidência:** confirmado · EI-69 · PR do EI-69 (curl contra `next start` antes e depois).

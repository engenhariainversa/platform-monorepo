# Marca — arquivos-fonte

`source/` guarda os vetores-mestre do kit de marca (pasta `BRAND ASSETS/LOGO/COPYRIGHT/BASE/SVG`
do Drive da Engenharia Inversa, versão com ®), renomeados por construção. Tudo o que o site e as
apresentações usam de logo sai deles:

| Arquivo | Construção |
|---|---|
| `imagotipo.svg` | símbolo + nome lado a lado (principal) |
| `imagotipo-empilhado.svg` | símbolo sobre o nome |
| `imagotipo-contorno.svg` | horizontal, em contorno |
| `isotipo.svg` | só o símbolo, com ® |
| `isotipo-contorno.svg` | símbolo em contorno |
| `simbolo.svg` | símbolo sem ® (favicon, UI pequena) |
| `logotipo.svg` | só o nome |

Cores e tipografia ficam em `src/brand/tokens.ts`.

## Regenerar

Depois de trocar um mestre em `source/`:

```bash
node packages/ui/scripts/generate-brand.mjs        # logo-data.ts, SVGs de download, favicons
docker run --rm -v "$PWD":/w -w /w node:20-bookworm-slim sh -c \
  "cd /tmp && npm i --silent --no-save sharp@0.33.5 && SHARP_DIR=/tmp node /w/packages/ui/scripts/render-brand-png.mjs"
cd apps/landing/public/marca && rm -f engenharia-inversa-marca.zip && zip -qr -X engenharia-inversa-marca.zip LEIA-ME.txt svg png
```

Ao mudar o visual dos cards de compartilhamento, suba `OG_CARD_DESIGN` em
`apps/landing/lib/presentation-meta.ts`: WhatsApp e X guardam o card pela URL, sem prazo.

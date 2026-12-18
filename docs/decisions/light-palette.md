# Decisões — paleta clara

## 2026-12-18 — Paleta clara derivada da marca (pedido do Pedro, antes do PR de tema)

- **Tokens em `packages/ui/src/brand/tokens.ts`**: `THEME_LIGHT` (mesmas chaves do `THEME` escuro), `LIGHT_ACCENTS`
  (preenchimento, texto sobre o preenchimento e tom de texto de cada destaque) e `LIGHT_ERROR`. Ainda não ligados
  ao Tailwind nem a um seletor de tema: isso é o PR de tema (web-design-system), que vai ler daqui.
- **Fundos do branco da marca ao preto, em passos curtos; texto no preto da marca.** Só os neutros intermediários
  são derivados.
- **Destaques como texto usam um tom escuro do mesmo matiz.** Sobre o branco da marca, como texto: azul 3,95:1,
  laranja 3,17:1, verde 2,25:1, amarelo 1,33:1. Os tons escuros passam 4,5:1 em todas as superfícies claras.
- **A ação principal usa o azul escuro (`#1B64AE`, o `inverse-primary` que o tema escuro já tinha).** Branco sobre
  o azul da marca dá 3,95:1. O azul da marca continua no logo, nos grafismos e em títulos grandes (3:1 basta).
- **Achado no tema escuro, para o PR de tema:** o botão primário atual (branco sobre o azul da marca) fica em
  3,95:1, AA só para texto grande. O teste `contrast.test.ts` documenta esse valor para que a correção apareça.
- **A seção em `/uso-da-marca` é desenhada com os próprios tokens claros** (estilos inline), independente do tema
  da página, e mostra o pior contraste de cada cor sobre as superfícies claras.

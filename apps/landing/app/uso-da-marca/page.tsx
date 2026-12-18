import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import {
  BRAND_COLORS,
  BRAND_COLOR_ORDER,
  BRAND_FONTS,
  BRAND_TAGLINE,
  LIGHT_ACCENTS,
  LIGHT_ERROR,
  LOGO_GEOMETRY,
  Logo,
  THEME_LIGHT,
  contrastRatio,
  type AccentName,
  type BrandColorName,
  type LogoName,
} from "@repo/ui/brand";
import { Navbar } from "../../components/navbar";
import { Footer } from "../../components/footer";
import { CopyValue } from "../../components/brand/copy-value";
import { SectionIndex } from "../../components/brand/section-index";
import { APPROVED_PAIRS, BRAND_ZIP, CONSTRUCTIONS, hex, logoFile } from "../../lib/brand-guide";
import { siteMetadata, siteUrl } from "../../lib/presentation-meta";
import { landingContent } from "../../lib/landing-content";

// The footer's social links come from the CMS, read per request like the home.
export const dynamic = "force-dynamic";

const DESCRIPTION =
  "Logo e variações, área de proteção, tamanho mínimo, cores, paleta clara, tipografia, usos corretos e incorretos e arquivos para baixar da marca Engenharia Inversa.";

export function generateMetadata(): Metadata {
  const site = siteMetadata();
  const url = `${siteUrl()}/uso-da-marca`;
  return {
    title: "Uso da marca",
    description: DESCRIPTION,
    alternates: { canonical: url },
    openGraph: { ...site.openGraph, url, title: "Uso da marca | Engenharia Inversa", description: DESCRIPTION },
    twitter: { ...site.twitter, title: "Uso da marca | Engenharia Inversa", description: DESCRIPTION },
  };
}

const SECTIONS = [
  { id: "logo", label: "Logo e variações" },
  { id: "protecao", label: "Área de proteção" },
  { id: "tamanho-minimo", label: "Tamanho mínimo" },
  { id: "cores", label: "Cores" },
  { id: "paleta-clara", label: "Paleta clara" },
  { id: "tipografia", label: "Tipografia" },
  { id: "usos-corretos", label: "Usos corretos" },
  { id: "usos-incorretos", label: "Usos incorretos" },
  { id: "downloads", label: "Downloads" },
] as const;

export default async function UsoDaMarcaPage() {
  const content = await landingContent();
  return (
    <>
      <Navbar />
      <main className="pt-20">
        <Hero />
        <div className="max-w-7xl mx-auto px-margin-mobile md:px-margin-desktop grid grid-cols-1 lg:grid-cols-12 gap-lg pb-xl">
          <SectionIndex sections={SECTIONS} label="Nesta página" />
          <div className="lg:col-span-9 space-y-xl">
            <LogoSection />
            <ClearSpaceSection />
            <MinimumSizeSection />
            <ColorsSection />
            <LightPaletteSection />
            <TypographySection />
            <CorrectUseSection />
            <IncorrectUseSection />
            <DownloadsSection />
          </div>
        </div>
      </main>
      <Footer content={content} />
    </>
  );
}

function Hero() {
  return (
    <section className="max-w-7xl mx-auto px-margin-mobile md:px-margin-desktop pt-xl pb-xl grid grid-cols-1 md:grid-cols-12 gap-lg items-end">
      <div className="md:col-span-8 space-y-md">
        <h1 className="font-headline text-[64px] leading-[0.9] md:text-[128px] text-on-surface">Uso da marca</h1>
        <p className="max-w-2xl text-lg text-on-surface-variant">
          Como aplicar a marca Engenharia Inversa sem perder o que ela é: bold, minimalista e direta. Se você vai
          divulgar uma live, citar um conteúdo ou montar uma parceria, comece por aqui e baixe os arquivos oficiais no
          fim da página.
        </p>
      </div>
      <div className="md:col-span-4 flex md:justify-end">
        <Logo variant="isotipo" title={null} className="w-32 md:w-56 h-auto text-primary" />
      </div>
    </section>
  );
}

function Section({ id, title, intro, children }: { id: string; title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <section id={id} tabIndex={-1} className="scroll-mt-28 space-y-md focus:outline-none">
      <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">{title}</h2>
      <div className="max-w-2xl text-on-surface-variant space-y-sm">{intro}</div>
      <div className="pt-sm">{children}</div>
    </section>
  );
}

/** A logo drawn on a brand-colour tile. */
function Tile({
  background,
  logo,
  variant,
  className = "",
  logoClassName = "h-16 w-auto",
}: {
  background: BrandColorName;
  logo: BrandColorName;
  variant: LogoName;
  className?: string;
  logoClassName?: string;
}) {
  return (
    <div
      className={`flex items-center justify-center rounded-xl ${background === "preto" ? "border border-outline-variant" : ""} ${className}`}
      style={{ backgroundColor: hex(background), color: hex(logo) }}
    >
      <Logo variant={variant} title={null} className={logoClassName} />
    </div>
  );
}

function LogoSection() {
  return (
    <Section
      id="logo"
      title="Logo e variações"
      intro={
        <>
          <p>
            O símbolo parte de um quadrado de cantos arredondados — sólido, mas não rígido. Dentro dele, blocos em
            perspectiva isométrica se empilham e formam um E; lido ao contrário, surge um segundo E, espelhado: a marca
            construída e depois invertida.
          </p>
          <p>
            Todas as versões levam o ® de marca registrada. Não remova nem reposicione o ®, e não redesenhe o nome:
            ele é grafado na Stack, tipografia exclusiva do logo.
          </p>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter">
        {CONSTRUCTIONS.map((construction) => (
          <figure key={construction.variant} className="space-y-sm">
            <Tile
              background="preto"
              logo="branco"
              variant={construction.variant}
              className="aspect-[3/2] p-lg"
              logoClassName="max-h-28 max-w-full w-auto h-auto"
            />
            <figcaption>
              <span className="block font-semibold text-on-surface">{construction.name}</span>
              <span className="block text-sm text-on-surface-variant">{construction.description}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}

function ClearSpaceSection() {
  return (
    <Section
      id="protecao"
      title="Área de proteção"
      intro={
        <p>
          Ao redor do logo fica um espaço livre de qualquer texto, imagem ou borda. A medida é <strong className="text-on-surface">x</strong>:
          um quarto da altura do símbolo. Ela vale para todos os lados e cresce junto com o logo.
        </p>
      }
    >
      <div className="rounded-xl border border-outline-variant p-md md:p-lg flex justify-center overflow-x-auto">
        {/* The dashed box is the protected area: padding = x = 25% of the logo height (h-24 → 24px). */}
        <div className="relative border-2 border-dashed border-primary/70 p-6 text-on-surface">
          <Logo title="Logo com área de proteção" className="h-24 w-auto" />
          <span className="absolute left-1/2 top-0 h-6 w-px -translate-x-1/2 bg-primary" aria-hidden />
          <span className="absolute left-1/2 top-0 -translate-x-1/2 translate-y-0.5 pl-2 text-xs text-primary" aria-hidden>
            x
          </span>
          <span className="absolute top-1/2 left-0 h-px w-6 -translate-y-1/2 bg-primary" aria-hidden />
        </div>
      </div>
    </Section>
  );
}

function MinimumSizeSection() {
  return (
    <Section
      id="tamanho-minimo"
      title="Tamanho mínimo"
      intro={
        <p>
          Abaixo desses tamanhos o nome deixa de ser lido e o símbolo perde os blocos. Em telas a referência é a
          largura em pixels; em impressos, em milímetros. Os exemplos abaixo estão no tamanho mínimo real.
        </p>
      }
    >
      <ul className="divide-y divide-outline-variant border-y border-outline-variant">
        {CONSTRUCTIONS.map((construction) => (
          <li key={construction.variant} className="grid grid-cols-[1fr_auto] sm:grid-cols-[200px_1fr_auto] items-center gap-md py-md">
            <div className="hidden sm:flex items-center text-on-surface">
              <Logo variant={construction.variant} title={null} style={{ width: construction.minSamplePx, height: "auto" }} />
            </div>
            <span className="text-on-surface">{construction.name}</span>
            <span className="text-right text-sm text-on-surface-variant">
              {construction.minScreen}
              <br />
              {construction.minPrint}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function ColorsSection() {
  return (
    <Section
      id="cores"
      title="Cores"
      intro={
        <p>
          Uma paleta vibrante, pensada para fugir do azul corporativo de tecnologia, equilibrada por um preto e um
          branco que dão contraste e a camada premium. O azul é a cor principal. Clique em um valor para copiá-lo.
        </p>
      }
    >
      <div className="space-y-gutter">
        {BRAND_COLOR_ORDER.map((name, i) => {
          const color = BRAND_COLORS[name];
          return (
            <div
              key={name}
              className={`rounded-xl p-md md:p-lg grid grid-cols-1 md:grid-cols-2 gap-md ${name === "preto" ? "border border-outline-variant" : ""}`}
              // Each band steps in like the blocks of the symbol.
              style={{ backgroundColor: color.hex, color: color.on, marginLeft: `min(${i * 4}%, ${i * 24}px)` }}
            >
              <div>
                <p className="font-headline text-[44px] leading-none">{color.name}</p>
                <p className="mt-sm text-sm opacity-80">{color.role}</p>
              </div>
              <div className="md:justify-self-end w-full md:max-w-xs">
                <CopyValue label="HEX" value={color.hex} />
                <CopyValue label="RGB" value={color.rgb.join(", ")} />
                <CopyValue label="CMYK" value={color.cmyk.join(", ")} />
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-md text-sm text-on-surface-variant max-w-2xl">
        CMYK por conversão padrão, sem perfil de cor: confira no software de impressão antes de fechar a arte final.
      </p>
    </Section>
  );
}

const LIGHT_NEUTRALS: { key: keyof typeof THEME_LIGHT; label: string; role: string }[] = [
  { key: "background", label: "Fundo", role: "O branco da marca" },
  { key: "surfaceLowest", label: "Superfície 0", role: "Cartões sobre o fundo" },
  { key: "surfaceLow", label: "Superfície 1", role: "Seções alternadas" },
  { key: "surface", label: "Superfície 2", role: "Blocos e campos" },
  { key: "surfaceHigh", label: "Superfície 3", role: "Hover, itens selecionados" },
  { key: "surfaceHighest", label: "Superfície 4", role: "O mais escuro dos fundos" },
  { key: "outlineVariant", label: "Divisória", role: "Linhas decorativas, sem contraste exigido" },
  { key: "outline", label: "Contorno", role: "Bordas de campos e controles (3:1)" },
  { key: "onSurfaceVariant", label: "Texto secundário", role: "Legendas e apoio (4,5:1)" },
  { key: "onSurface", label: "Texto", role: "O preto da marca" },
];

const ACCENT_LABELS: Record<AccentName, string> = { azul: "Azul", amarelo: "Amarelo", laranja: "Laranja", verde: "Verde" };

/** "7,9:1" — the worst case over every light surface, in Brazilian notation. */
function worstRatio(color: string, surfaces: string[]): string {
  const ratio = Math.min(...surfaces.map((surface) => contrastRatio(color, surface)));
  return `${(Math.floor(ratio * 10) / 10).toFixed(1).replace(".", ",")}:1`;
}

const LIGHT_SURFACES = [
  THEME_LIGHT.background,
  THEME_LIGHT.surfaceLowest,
  THEME_LIGHT.surfaceLow,
  THEME_LIGHT.surface,
  THEME_LIGHT.surfaceHigh,
  THEME_LIGHT.surfaceHighest,
];

function LightPaletteSection() {
  const t = THEME_LIGHT;
  return (
    <Section
      id="paleta-clara"
      title="Paleta clara"
      intro={
        <p>
          Para interfaces e peças com fundo claro. Os fundos partem do branco da marca e escurecem em passos curtos
          até o preto; o texto é o preto da marca. As cores de destaque continuam as da marca como preenchimento, mas,
          como texto sobre fundo claro, nenhuma delas chega ao contraste mínimo (AA, 4,5:1): para texto, links e ícones
          use o tom escuro de cada uma, do mesmo matiz. Toda combinação abaixo passa em AA em qualquer fundo claro.
        </p>
      }
    >
      {/* Rendered with the light tokens themselves, whatever the page theme. */}
      <div className="rounded-xl border border-outline-variant overflow-hidden" style={{ backgroundColor: t.background, color: t.onSurface }}>
        <div className="p-md md:p-lg grid grid-cols-1 md:grid-cols-2 gap-lg">
          <div className="space-y-md">
            <p className="font-headline text-[40px] leading-none">{BRAND_TAGLINE}</p>
            <p className="text-sm" style={{ color: t.onSurfaceVariant }}>
              Texto secundário, para legendas e apoio. Um{" "}
              <a href="#paleta-clara" className="underline underline-offset-4" style={{ color: LIGHT_ACCENTS.azul.text }}>
                link em azul escuro
              </a>
              .
            </p>
            <div className="flex flex-wrap gap-sm">
              <span className="rounded-lg px-md py-sm font-bold text-sm uppercase" style={{ backgroundColor: LIGHT_ACCENTS.azul.fill, color: LIGHT_ACCENTS.azul.onFill }}>
                Ação principal
              </span>
              <span className="rounded-lg px-md py-sm font-bold text-sm uppercase border" style={{ borderColor: t.outline, color: t.onSurface }}>
                Secundária
              </span>
            </div>
            <div className="rounded-lg px-md py-sm text-sm border" style={{ backgroundColor: t.surfaceLowest, borderColor: t.outline, color: t.onSurfaceVariant }}>
              seu@email.com
            </div>
            <div className="flex flex-wrap gap-xs">
              {(Object.keys(ACCENT_LABELS) as AccentName[]).map((name) => (
                <span key={name} className="rounded px-sm py-0.5 text-xs font-bold" style={{ backgroundColor: LIGHT_ACCENTS[name].fill, color: LIGHT_ACCENTS[name].onFill }}>
                  {ACCENT_LABELS[name]}
                </span>
              ))}
              <span className="rounded px-sm py-0.5 text-xs font-bold" style={{ backgroundColor: LIGHT_ERROR.container, color: LIGHT_ERROR.onContainer }}>
                Erro
              </span>
            </div>
          </div>
          <div className="rounded-lg p-md space-y-sm" style={{ backgroundColor: t.surface }}>
            {(Object.keys(ACCENT_LABELS) as AccentName[]).map((name) => (
              <p key={name} className="text-sm font-semibold" style={{ color: LIGHT_ACCENTS[name].text }}>
                {ACCENT_LABELS[name]} escuro: texto sobre superfície
              </p>
            ))}
            <p className="text-sm font-semibold" style={{ color: LIGHT_ERROR.text }}>
              Erro: mensagem de validação
            </p>
          </div>
        </div>
      </div>

      <h3 className="font-headline text-2xl text-on-surface mt-lg mb-md">Neutros</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter">
        {LIGHT_NEUTRALS.map(({ key, label, role }) => {
          const hexValue = t[key];
          const isText = key === "onSurface" || key === "onSurfaceVariant";
          return (
            <div key={key} className="rounded-xl overflow-hidden border border-outline-variant" style={{ backgroundColor: t.background, color: t.onSurface }}>
              <div className="h-16" style={{ backgroundColor: hexValue }} />
              <div className="p-sm">
                <p className="font-semibold">{label}</p>
                <p className="text-xs" style={{ color: t.onSurfaceVariant }}>
                  {role}
                  {isText || key === "outline" ? ` · pior caso ${worstRatio(hexValue, LIGHT_SURFACES)}` : ""}
                </p>
                <CopyValue label="HEX" value={hexValue} />
              </div>
            </div>
          );
        })}
      </div>

      <h3 className="font-headline text-2xl text-on-surface mt-lg mb-md">Destaques</h3>
      <div className="space-y-gutter">
        {(Object.keys(ACCENT_LABELS) as AccentName[]).map((name) => {
          const accent = LIGHT_ACCENTS[name];
          return (
            <div key={name} className="rounded-xl grid grid-cols-1 md:grid-cols-2 overflow-hidden border border-outline-variant" style={{ backgroundColor: t.background, color: t.onSurface }}>
              <div className="p-md" style={{ backgroundColor: accent.fill, color: accent.onFill }}>
                <p className="font-headline text-[32px] leading-none">{ACCENT_LABELS[name]}</p>
                <p className="mt-xs text-sm">Preenchimento · texto em cima {worstRatio(accent.onFill, [accent.fill])}</p>
                <CopyValue label="HEX" value={accent.fill} />
              </div>
              <div className="p-md">
                <p className="font-semibold text-lg" style={{ color: accent.text }}>
                  {ACCENT_LABELS[name]} escuro
                </p>
                <p className="mt-xs text-sm" style={{ color: t.onSurfaceVariant }}>
                  Texto, links e ícones · pior caso {worstRatio(accent.text, LIGHT_SURFACES)}
                </p>
                <CopyValue label="HEX" value={accent.text} />
              </div>
            </div>
          );
        })}
      </div>

      <ul className="mt-md space-y-xs text-sm text-on-surface-variant max-w-2xl list-disc pl-md">
        <li>A ação principal usa o azul escuro: texto branco sobre o azul da marca fica em 3,95:1.</li>
        <li>O azul da marca segue nos grafismos, no logo e em títulos grandes (acima de 24 px), onde 3:1 basta.</li>
        <li>Amarelo só como preenchimento, com texto preto. Como texto, use o amarelo escuro.</li>
      </ul>
    </Section>
  );
}

function TypographySection() {
  return (
    <Section
      id="tipografia"
      title="Tipografia"
      intro={
        <p>
          Duas famílias, com papéis que não se misturam. O nome no logo usa uma terceira, a Stack, que fica só no logo.
        </p>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter">
        <div className="rounded-xl bg-surface-container p-lg space-y-md">
          <p className="font-headline text-[88px] leading-[0.85] text-on-surface">Realce</p>
          <p className="font-headline text-[32px] leading-none text-secondary">{BRAND_TAGLINE}</p>
          <p className="text-sm text-on-surface-variant">
            Principal. Sempre em caixa alta, em títulos e frases curtas de impacto. Tracking −25.
          </p>
          <a href={BRAND_FONTS.display.source} className="inline-block text-sm text-on-surface underline underline-offset-4 hover:text-primary">
            Baixar a Realce na Plau (gratuita para uso pessoal e comercial)
          </a>
        </div>
        <div className="rounded-xl bg-surface-container p-lg space-y-md">
          <p className="text-[64px] leading-[0.95] font-semibold tracking-[-0.05em] text-on-surface">Overused Grotesk</p>
          <p className="text-lg text-on-surface">
            Desenvolvimento mobile do jeito que nunca te ensinaram: direto, acessível e sem enrolação.
          </p>
          <p className="text-sm text-on-surface-variant">
            Apoio. Textos corridos, títulos secundários e interface. Tracking −50 em peças gráficas.
          </p>
          <a href={BRAND_FONTS.body.source} className="inline-block text-sm text-on-surface underline underline-offset-4 hover:text-primary">
            Baixar a Overused Grotesk (licença SIL OFL)
          </a>
        </div>
      </div>
    </Section>
  );
}

function CorrectUseSection() {
  return (
    <Section
      id="usos-corretos"
      title="Usos corretos"
      intro={
        <p>
          O logo vai em uma cor só, sempre da paleta, sobre um fundo liso que dê contraste. Estas são as combinações
          aprovadas; qualquer outra fica abaixo do contraste mínimo de 3:1.
        </p>
      }
    >
      <div className="space-y-md">
        {APPROVED_PAIRS.map(({ background, logo }) => (
          <div key={background} className="space-y-xs">
            <p className="text-sm text-on-surface-variant">Sobre {BRAND_COLORS[background].name.toLowerCase()}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-gutter">
              {logo.map((color) => (
                <figure key={color}>
                  <Tile background={background} logo={color} variant="isotipo" className="aspect-square p-md" logoClassName="h-14 w-auto" />
                  <figcaption className="mt-xs text-xs text-on-surface-variant">
                    Logo {BRAND_COLORS[color].name.toLowerCase()}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

const MISUSES: { label: string; logoStyle?: CSSProperties; background?: string; color?: string; render?: ReactNode }[] = [
  { label: "Não distorça nem estique", logoStyle: { transform: "scaleX(1.5)" } },
  { label: "Não gire", logoStyle: { transform: "rotate(-14deg)" } },
  { label: "Não use cores fora da paleta", color: "#9B5DE5" },
  { label: "Não aplique sombra, brilho ou contorno", logoStyle: { filter: "drop-shadow(6px 6px 0 #EC5F2D)" } },
  { label: "Não use sobre fundo sem contraste", background: BRAND_COLORS.branco.hex, color: BRAND_COLORS.amarelo.hex },
  { label: "Não aplique degradê", render: <GradientLogo /> },
];

function GradientLogo() {
  const { viewBox, paths } = LOGO_GEOMETRY.isotipo;
  return (
    <svg viewBox={viewBox} className="h-16 w-auto" aria-hidden>
      <defs>
        <linearGradient id="misuse-gradient" x1="0" x2="1">
          <stop offset="0%" stopColor={BRAND_COLORS.azul.hex} />
          <stop offset="100%" stopColor={BRAND_COLORS.laranja.hex} />
        </linearGradient>
      </defs>
      {paths.map((d) => (
        <path key={d} d={d} fill="url(#misuse-gradient)" />
      ))}
    </svg>
  );
}

function IncorrectUseSection() {
  return (
    <Section
      id="usos-incorretos"
      title="Usos incorretos"
      intro={
        <p>
          A marca é chapada, geométrica e sem efeito. Tudo o que muda o desenho, a proporção ou a cor do logo está
          fora — mesmo quando parece um detalhe.
        </p>
      }
    >
      <div className="grid grid-cols-2 md:grid-cols-3 gap-gutter">
        {MISUSES.map((misuse) => (
          <figure key={misuse.label}>
            <div
              className="relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-outline-variant p-md"
              style={{ backgroundColor: misuse.background ?? BRAND_COLORS.preto.hex, color: misuse.color ?? BRAND_COLORS.branco.hex }}
            >
              {misuse.render ?? <Logo variant="isotipo" title={null} className="h-16 w-auto" style={misuse.logoStyle} />}
              {/* The strike-through marks the example as wrong for every viewer, not only by colour. */}
              <span className="absolute inset-x-6 top-1/2 h-1 -translate-y-1/2 -rotate-45 rounded-full bg-error" aria-hidden />
            </div>
            <figcaption className="mt-xs text-sm text-on-surface">{misuse.label}</figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}

function DownloadsSection() {
  return (
    <Section
      id="downloads"
      title="Downloads"
      intro={
        <p>
          Arquivos oficiais, em SVG (vetor, para qualquer tamanho) e PNG (fundo transparente, 2000 px de largura), em
          todas as cores da paleta. O pacote completo tem todas as versões.
        </p>
      }
    >
      <a
        href={BRAND_ZIP}
        download
        className="inline-flex items-center gap-sm rounded-lg bg-primary px-lg py-md font-semibold text-on-primary glow-primary"
      >
        Baixar o pacote completo (.zip)
      </a>
      <div className="mt-lg divide-y divide-outline-variant border-y border-outline-variant">
        {CONSTRUCTIONS.map((construction) => (
          <div key={construction.variant} className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-md py-md items-center">
            <div className="flex items-center gap-sm text-on-surface">
              <Logo variant={construction.variant} title={null} className="h-8 w-auto max-w-[120px]" />
            </div>
            <div>
              <p className="font-semibold text-on-surface">{construction.name}</p>
              <ul className="mt-xs flex flex-wrap gap-x-md gap-y-xs text-sm">
                {BRAND_COLOR_ORDER.map((color) => (
                  <li key={color} className="flex items-center gap-xs text-on-surface-variant">
                    <span
                      className="inline-block h-3 w-3 rounded-sm border border-outline-variant"
                      style={{ backgroundColor: hex(color) }}
                      aria-hidden
                    />
                    {BRAND_COLORS[color].name}
                    <a className="text-on-surface underline underline-offset-4 hover:text-primary" href={logoFile(construction.variant, color, "svg")} download aria-label={`${construction.name} ${BRAND_COLORS[color].name.toLowerCase()} em SVG`}>
                      SVG
                    </a>
                    <a className="text-on-surface underline underline-offset-4 hover:text-primary" href={logoFile(construction.variant, color, "png")} download aria-label={`${construction.name} ${BRAND_COLORS[color].name.toLowerCase()} em PNG`}>
                      PNG
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

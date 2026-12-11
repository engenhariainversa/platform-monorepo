import type { SVGProps } from "react";
import { BRAND_NAME } from "./tokens";
import { LOGO_GEOMETRY, type LogoName } from "./logo-data";

export type LogoProps = Omit<SVGProps<SVGSVGElement>, "viewBox" | "children"> & {
  /**
   * Which construction of the brand kit:
   * - `imagotipo` symbol + wordmark side by side (default)
   * - `imagotipo-empilhado` symbol over the wordmark
   * - `imagotipo-contorno` / `isotipo-contorno` outline versions
   * - `isotipo` the symbol alone, with the ® mark
   * - `simbolo` the symbol without the mark, for favicons and small UI spots
   * - `logotipo` the wordmark alone
   */
  variant?: LogoName;
  /**
   * Accessible name. Defaults to the brand name; pass `null` when the logo sits
   * next to text that already says it, so screen readers do not repeat it.
   */
  title?: string | null;
};

/**
 * The Engenharia Inversa logo, inline so it takes `currentColor`: set the
 * colour with a text-* class (`text-on-surface`, `text-primary`…). Size it by
 * height (`h-8 w-auto`); the viewBox keeps the proportions.
 */
export function Logo({ variant = "imagotipo", title = BRAND_NAME, ...props }: LogoProps) {
  const { viewBox, paths } = LOGO_GEOMETRY[variant];
  const labelled = title !== null;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={viewBox}
      fill="currentColor"
      role={labelled ? "img" : undefined}
      aria-label={labelled ? title : undefined}
      aria-hidden={labelled ? undefined : true}
      focusable="false"
      {...props}
    >
      {labelled && <title>{title}</title>}
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

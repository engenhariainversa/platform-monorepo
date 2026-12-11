import type { CoverContent } from "@repo/slides";
import { BRAND_STRIPE } from "../canvas";
import { Logo } from "../../brand/logo";

export function CoverSlide({ content }: { content: CoverContent }) {
  return (
    <div className="absolute inset-0 flex items-center gap-[64px] px-[120px]">
      <div className="relative flex-1 space-y-[40px]">
        {content.label && (
          <span className="block font-label font-semibold uppercase tracking-[0.2em] text-[28px] text-secondary">
            {content.label}
          </span>
        )}
        <h1 className="font-headline text-[132px] leading-[0.95] text-on-surface">
          {content.title}
        </h1>
        {content.subtitle && (
          <p className="max-w-[1000px] text-[36px] leading-[1.4] text-on-surface-variant">
            {content.subtitle}
          </p>
        )}
        <div className="h-[6px] w-[360px] rounded-full" style={{ background: BRAND_STRIPE }} />
        {content.date && (
          <p className="font-code text-[28px] text-on-surface-variant">{content.date}</p>
        )}
      </div>
      {/* `showMascot` predates the EI-58 rebrand; the field now shows the brand
          symbol, so decks already saved keep their choice without a migration. */}
      {content.showMascot && (
        <Logo variant="isotipo" title={null} className="relative w-[520px] h-auto shrink-0 text-primary" />
      )}
    </div>
  );
}

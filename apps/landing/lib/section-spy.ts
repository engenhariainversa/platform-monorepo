/**
 * Scroll-spy for an in-page index. Sections are watched through a thin band of
 * the viewport (ACTIVE_BAND_ROOT_MARGIN); the active one is the first section,
 * in page order, that crosses the band. When none does (the band sits in the gap
 * between two sections) the previous choice stays.
 */

/** Band from 30% to 40% of the viewport height, below the fixed navbar. */
export const ACTIVE_BAND_ROOT_MARGIN = "-30% 0px -60% 0px";

/** Pixels from the bottom of the page that count as "reached the end". */
export const BOTTOM_TOLERANCE_PX = 4;

export function pickActiveSection(
  order: readonly string[],
  inBand: ReadonlySet<string>,
  previous: string | null,
  atPageBottom = false,
): string | null {
  // At the very end the last section may be too short to reach the band.
  if (atPageBottom && order.length > 0) return order[order.length - 1];
  return order.find((id) => inBand.has(id)) ?? previous;
}

export function isAtPageBottom(scrollY: number, viewportHeight: number, documentHeight: number): boolean {
  return scrollY + viewportHeight >= documentHeight - BOTTOM_TOLERANCE_PX;
}

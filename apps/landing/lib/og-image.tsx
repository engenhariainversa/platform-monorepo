import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { OgCard } from "./og-card";
import { OG_IMAGE_SIZE, type CoverInfo } from "./presentation-meta";

type Font = { name: string; data: Buffer; weight: 400 | 600; style: "normal" };
type Assets = { fonts: Font[] };

// Read once per process. `next dev` and `next start` both run from apps/landing,
// and the runtime image ships `public/`, so the files are always on disk.
let assets: Promise<Assets> | null = null;

function loadAssets(): Promise<Assets> {
  const publicDir = path.join(process.cwd(), "public");
  // Satori reads TTF/OTF/WOFF but not WOFF2 or variable fonts, hence the
  // static OTF cut of Overused Grotesk next to the site's variable WOFF2.
  assets ??= Promise.all([
    readFile(path.join(publicDir, "fonts/realce-black.otf")),
    readFile(path.join(publicDir, "fonts/overused-grotesk-semibold.otf")),
  ]).then(
    ([realce, grotesk600]) => ({
      fonts: [
        { name: "Realce", data: realce, weight: 400, style: "normal" },
        { name: "Overused Grotesk", data: grotesk600, weight: 600, style: "normal" },
      ],
    }),
    (error) => {
      assets = null;
      throw error;
    },
  );
  return assets;
}

/**
 * The share card as PNG bytes. ImageResponse renders lazily, inside its body
 * stream: a failure there surfaces as a 200 with a truncated body. Rendering
 * to a buffer first turns it into a 500 a scraper will not cache as the card
 * (docs/lessons/2026-11-23-next-og-gradient-stop-without-unit.md).
 */
export async function renderOgPng(cover: CoverInfo): Promise<ArrayBuffer> {
  const { fonts } = await loadAssets();
  const image = new ImageResponse(<OgCard cover={cover} />, { ...OG_IMAGE_SIZE, fonts });
  return image.arrayBuffer();
}

/** A PNG response with the given Cache-Control (ImageResponse's own default is a one-year immutable cache). */
export function pngResponse(png: ArrayBuffer, cacheControl: string): Response {
  return new Response(png, { headers: { "content-type": "image/png", "cache-control": cacheControl } });
}

/**
 * Route handler for a fixed card (no deck data in it): rendered once per
 * process and cacheable anywhere, since it is the same for every request.
 */
export function staticCardHandler(cover: CoverInfo) {
  let png: Promise<ArrayBuffer> | null = null;
  return async function GET(): Promise<Response> {
    png ??= renderOgPng(cover).catch((error: unknown) => {
      png = null;
      throw error;
    });
    return pngResponse(await png, STATIC_CARD_CACHE);
  };
}

/** Fixed cards: a day in browsers and at the Cloudflare edge. */
export const STATIC_CARD_CACHE = "public, max-age=86400, s-maxage=86400";

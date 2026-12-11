#!/usr/bin/env node
// Renders the logo downloads (apps/landing/public/marca/svg) to transparent
// PNGs, 2000 px wide, in apps/landing/public/marca/png. Run generate-brand.mjs
// first. sharp is not a dependency of the repo; the script loads it from the
// folder in SHARP_DIR, so it runs in a throwaway container:
//
//   docker run --rm -v "$PWD":/w -w /w node:20-bookworm-slim sh -c \
//     "cd /tmp && npm i --silent --no-save sharp@0.33.5 && SHARP_DIR=/tmp node /w/packages/ui/scripts/render-brand-png.mjs"
//
// Then zip the whole kit (README in packages/ui/brand/README.md).

import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const svgDir = path.join(root, "apps/landing/public/marca/svg");
const pngDir = path.join(root, "apps/landing/public/marca/png");
const WIDTH = 2000;

const sharpDir = process.env.SHARP_DIR;
if (!sharpDir) throw new Error("set SHARP_DIR to a folder with sharp installed (see the header of this file)");
const sharp = createRequire(path.join(sharpDir, "noop.js"))("sharp");

await rm(pngDir, { recursive: true, force: true });
await mkdir(pngDir, { recursive: true });
const files = (await readdir(svgDir)).filter((f) => f.endsWith(".svg")).sort();
for (const file of files) {
  const svg = await readFile(path.join(svgDir, file));
  // density high enough that the raster is drawn at (or above) the target width, not upscaled.
  await sharp(svg, { density: 1200 })
    .resize({ width: WIDTH })
    .png({ compressionLevel: 9 })
    .toFile(path.join(pngDir, file.replace(/\.svg$/, ".png")));
}
console.log(`${files.length} PNGs in ${path.relative(root, pngDir)}`);

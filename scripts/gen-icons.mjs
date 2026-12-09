// Generate PWA icons (192x192 and 512x512) for Meu Desfralde.
// Uses sharp to rasterize an SVG: a rounded vivid-orange (#F08916) square with a white star/diaper glyph.
// Brand palette is from the user-supplied palette image (cream #FBF3E9 + orange #F08916 + slate #464F53).
//
// Run with: `node scripts/gen-icons.mjs`
// Outputs: public/icon-192.png, public/icon-512.png, public/apple-touch-icon.png
//
// This script is run at build/setup time only. It is not imported by the app.

import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const OUT_DIR = path.resolve(process.cwd(), "public");

function svgFor(size) {
  // Brand: vivid orange #F08916 background, white star + diaper arc glyph
  const r = size * 0.22; // corner radius
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F8A13B"/>
      <stop offset="100%" stop-color="#D2740C"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="${size}" height="${size}" rx="${r}" ry="${r}" fill="url(#bg)"/>
  <!-- Star -->
  <g transform="translate(${size / 2} ${size * 0.42})">
    <path
      transform="translate(${-size * 0.22} ${-size * 0.22}) scale(${size * 0.2})"
      d="M5.5 0.5l1.36 3.34L10.5 4.2l-2.66 2.36 0.83 3.55L5.5 8.45l-3.17 1.66 0.83-3.55L0.5 4.2l3.64-0.36L5.5 0.5z"
      fill="#FFFFFF" stroke="#FFFFFF" stroke-width="0.2" stroke-linejoin="round"/>
  </g>
  <!-- Diaper arc (subtle) -->
  <path d="M ${size * 0.25} ${size * 0.66}
           Q ${size / 2} ${size * 0.78} ${size * 0.75} ${size * 0.66}"
        stroke="#FFFFFF" stroke-width="${size * 0.04}" fill="none"
        stroke-linecap="round" opacity="0.85"/>
  <circle cx="${size * 0.25}" cy="${size * 0.66}" r="${size * 0.025}" fill="#FFFFFF"/>
  <circle cx="${size * 0.75}" cy="${size * 0.66}" r="${size * 0.025}" fill="#FFFFFF"/>
</svg>`;
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  for (const size of [192, 512]) {
    const buf = await sharp(Buffer.from(svgFor(size)))
      .png()
      .toBuffer();
    const outPath = path.join(OUT_DIR, `icon-${size}.png`);
    await sharp(buf).toFile(outPath);
    console.log("Wrote", outPath);
  }
  // apple-touch-icon: 180x180 with a slightly bigger margin
  const apple = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180">
  <rect width="180" height="180" fill="#F08916"/>
  <g transform="translate(90 78)">
    <path transform="translate(-44 -44) scale(40)"
      d="M5.5 0.5l1.36 3.34L10.5 4.2l-2.66 2.36 0.83 3.55L5.5 8.45l-3.17 1.66 0.83-3.55L0.5 4.2l3.64-0.36L5.5 0.5z"
      fill="#FFFFFF" stroke="#FFFFFF" stroke-width="0.2" stroke-linejoin="round"/>
  </g>
  <path d="M45 120 Q 90 142 135 120" stroke="#FFFFFF" stroke-width="7" fill="none" stroke-linecap="round"/>
</svg>`;
  const applePath = path.join(OUT_DIR, "apple-touch-icon.png");
  await sharp(Buffer.from(apple)).png().toFile(applePath);
  console.log("Wrote", applePath);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

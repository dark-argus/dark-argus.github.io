#!/usr/bin/env node
/**
 * Generate the PWA / home-screen icons from the line-art Argus eye.
 *
 *   node scripts/gen-icons.mjs
 *
 * Writes (committed, so the build never depends on this script):
 *   public/icon-192.png            192×192  "any"
 *   public/icon-512.png            512×512  "any"
 *   public/icon-maskable-512.png   512×512  "maskable" (mark inside the 80 % safe circle)
 *   public/apple-touch-icon.png    180×180  (opaque, iOS rounds the corners itself)
 *
 * The mark geometry lives in src/lib/eye-mark.ts (shared with the OG cards).
 * Node ≥ 22.18 strips TypeScript types natively, so it is imported directly.
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { BRAND, eyeMarkSvg } from '../src/lib/eye-mark.ts';

const out = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));

const icons = [
  // "any" icons: generous mark, ~12 % margin each side
  { file: 'icon-192.png', size: 192, scale: 0.78 },
  { file: 'icon-512.png', size: 512, scale: 0.78 },
  // maskable: the OS may crop to a circle of 80 % diameter, so keep the mark ≲ 60 %
  { file: 'icon-maskable-512.png', size: 512, scale: 0.6 },
  // iOS home screen: opaque square, rounded by the OS
  { file: 'apple-touch-icon.png', size: 180, scale: 0.74 },
];

for (const { file, size, scale } of icons) {
  // A slightly heavier stroke at small sizes keeps the line art crisp.
  const stroke = size <= 192 ? 3.1 : 2.75;
  const svg = eyeMarkSvg({ background: BRAND.ink, color: BRAND.ember, scale, stroke, size: size * 4 });
  const png = await sharp(Buffer.from(svg), { density: 72 * 4 })
    .resize(size, size)
    .flatten({ background: BRAND.ink })
    .png({ compressionLevel: 9, palette: true, quality: 90, effort: 10 })
    .toBuffer();
  await writeFile(out(file), png);
  console.log(`✓ public/${file} (${size}×${size}, ${(png.length / 1024).toFixed(1)} KB)`);
}

/**
 * The Argus eye, line-art version (design system v2 "Operator Dossier").
 * One source for every raster use of the mark:
 *   - scripts/gen-icons.mjs   → PWA / apple-touch icons in public/
 *   - src/pages/og/[...slug].png.ts → Open Graph cards
 * Geometry lives on a 64×64 grid centred on (32, 32). Plain string output so
 * it works in Node scripts, Satori (<img src="data:…">) and sharp alike.
 * Kept dependency-free and erasable-syntax-only so Node can import it directly.
 */

export const BRAND = {
  ink: '#0A0B0D',
  bone: '#F3F0E8',
  ember: '#FF5A1F',
} as const;

export interface EyeMarkOptions {
  /** Line + pupil colour. */
  color?: string;
  /** Optional full-bleed background (square). Omit for transparent. */
  background?: string;
  /** Mark width as a fraction of the 64-unit canvas (0–1). 0.875 ≈ edge to edge with breathing room. */
  scale?: number;
  /** Stroke width in grid units (before scale). */
  stroke?: number;
  /** Draw the three "watching" ticks above the lid. */
  ticks?: boolean;
}

/** Inner SVG markup (no <svg> wrapper), drawn on the 64-unit grid. */
export function eyeMarkPaths({ color = BRAND.ember, stroke = 2.75, ticks = true }: EyeMarkOptions = {}): string {
  const s = `stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" fill="none"`;
  return [
    // lid: a long almond, slightly flatter than a lemon
    `<path d="M5 34C14.5 19.5 49.5 19.5 59 34C49.5 48.5 14.5 48.5 5 34Z" ${s}/>`,
    // iris ring + solid pupil
    `<circle cx="32" cy="34" r="9.5" ${s}/>`,
    `<circle cx="32" cy="34" r="3.9" fill="${color}"/>`,
    // three lashes / scan ticks — "a hundred eyes", abbreviated
    ...(ticks
      ? [
          `<path d="M32 9.5V14" ${s}/>`,
          `<path d="M18.5 13L21 17" ${s}/>`,
          `<path d="M45.5 13L43 17" ${s}/>`,
        ]
      : []),
  ].join('');
}

/** Complete standalone SVG document. */
export function eyeMarkSvg(opts: EyeMarkOptions & { size?: number } = {}): string {
  const { background, scale = 0.875, size = 64, ticks = true } = opts;
  // Mark bounding box: x 5→59 (54u); y 9.5→44.9 with ticks, 23.1→44.9 without. Re-centre it.
  const k = (64 * scale) / 54;
  const cy = ticks ? 27.2 : 34;
  const tx = 32 - 32 * k;
  const ty = 32 - cy * k;
  const bg = background ? `<rect width="64" height="64" fill="${background}"/>` : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">` +
    bg +
    `<g transform="translate(${tx.toFixed(3)} ${ty.toFixed(3)}) scale(${k.toFixed(4)})">${eyeMarkPaths(opts)}</g>` +
    `</svg>`
  );
}

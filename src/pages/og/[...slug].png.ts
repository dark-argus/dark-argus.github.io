/**
 * Build-time Open Graph cards (1200×630 PNG) with Satori + resvg, in the
 * v2 "Operator Dossier" look: ink background, hairline grid, mono § eyebrow,
 * huge Archivo Expanded title, ember accent bar, line-art eye + wordmark.
 *
 *   /og/default.png            → site card (home, index + static pages)
 *   /og/writeups/<id>.png      → per writeup
 *   /og/research/<id>.png      → per research post
 *
 * Satori can't read woff2, so OG-only .woff subsets live in src/assets/og/
 * (Archivo: OFL-1.1, see LICENSE-archivo.txt; JetBrains Mono: OFL-1.1).
 * These files are build inputs only — they're never shipped to visitors.
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { SITE } from '~site';
import { getAllPosts, isResearch, isoDate, type AnyPost } from '@/lib/posts';
import { BRAND, eyeMarkSvg } from '@/lib/eye-mark';

export const getStaticPaths = (async () => {
  const posts = await getAllPosts();
  return [
    { params: { slug: 'default' }, props: { post: undefined } },
    ...posts.map((post) => ({ params: { slug: `${post.collection}/${post.id}` }, props: { post } })),
  ];
}) satisfies GetStaticPaths;

/** Ops (dark) tokens from docs/DESIGN.md. */
const C = {
  bg: BRAND.ink,
  surface: '#14171C',
  text: '#ECE9E2',
  soft: '#C4C1BA',
  muted: '#8F8C86',
  line: 'rgba(236,233,226,0.10)',
  lineStrong: 'rgba(236,233,226,0.22)',
  ember: BRAND.ember,
  emberText: '#FF6B35',
  phosphor: '#9DF26B',
  warn: '#FFC53D',
  crit: '#FF4D6A',
  intel: '#6FD3FF',
};
const DIFFICULTY_TONE: Record<string, string> = { easy: C.phosphor, medium: C.warn, hard: C.ember, insane: C.crit };

type Weight = 500 | 700 | 800 | 900;
let fonts: { name: string; data: Buffer; weight: Weight; style: 'normal' }[] | undefined;
async function loadFonts() {
  const f = (p: string) => readFile(resolve(process.cwd(), 'src/assets/og', p));
  fonts ??= [
    { name: 'Archivo Expanded', data: await f('archivo-expanded-800.woff'), weight: 800, style: 'normal' },
    { name: 'Archivo Expanded', data: await f('archivo-expanded-900.woff'), weight: 900, style: 'normal' },
    { name: 'Archivo', data: await f('archivo-500.woff'), weight: 500, style: 'normal' },
    { name: 'JetBrains Mono', data: await f('jetbrains-mono-500.woff'), weight: 500, style: 'normal' },
    { name: 'JetBrains Mono', data: await f('jetbrains-mono-700.woff'), weight: 700, style: 'normal' },
  ];
  return fonts;
}

const dataUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

/** Hairline grid (60px) with a slightly stronger 240px major grid, fading out to the left. */
const gridUri = dataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      <pattern id="m" width="60" height="60" patternUnits="userSpaceOnUse" x="0" y="15">
        <path d="M60 0H0V60" fill="none" stroke="#ECE9E2" stroke-opacity="0.055" stroke-width="1"/>
      </pattern>
      <pattern id="M" width="240" height="240" patternUnits="userSpaceOnUse" x="0" y="15">
        <path d="M240 0H0V240" fill="none" stroke="#ECE9E2" stroke-opacity="0.09" stroke-width="1"/>
      </pattern>
      <linearGradient id="f" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stop-color="#fff" stop-opacity="0.25"/>
        <stop offset="0.55" stop-color="#fff" stop-opacity="0.9"/>
        <stop offset="1" stop-color="#fff" stop-opacity="1"/>
      </linearGradient>
      <mask id="k"><rect width="1200" height="630" fill="url(#f)"/></mask>
      <radialGradient id="g" cx="1" cy="0" r="0.9">
        <stop offset="0" stop-color="${C.ember}" stop-opacity="0.16"/>
        <stop offset="1" stop-color="${C.ember}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1200" height="630" fill="url(#g)"/>
    <g mask="url(#k)"><rect width="1200" height="630" fill="url(#m)"/><rect width="1200" height="630" fill="url(#M)"/></g>
  </svg>`,
);
const markUri = dataUri(eyeMarkSvg({ color: C.ember, scale: 0.98, stroke: 3, size: 128 }));
// Big ghosted eye behind the title, right side (no ticks: calmer).
const ghostUri = dataUri(eyeMarkSvg({ color: C.text, scale: 1, stroke: 0.9, ticks: false, size: 640 }));

interface Card {
  eyebrow: string[];
  tone: string;
  /** One string (auto-wrapped) or explicit lines (stacked). */
  head: string | string[];
  tail?: string;
  meta: string[];
  cve?: string;
}

/** "Puppet — HTB Mini Pro Lab Writeup (…)" → head "Puppet", tail the rest. */
function splitTitle(title: string): { head: string; tail?: string } {
  const m = title.match(/^(.{2,48}?)\s+[—–-]{1,2}\s+(.+)$/);
  return m ? { head: m[1]!, tail: m[2]! } : { head: title };
}

function cardFor(post?: AnyPost): Card {
  if (!post) {
    return {
      eyebrow: ['Case files', 'Security research', 'CTF writeups'],
      tone: C.ember,
      head: [...SITE.heroLines],
      tail: `Security research, CTF writeups and lab notes by ${SITE.author.name}.`,
      meta: [new URL(SITE.url).host, `@${SITE.author.handle}`],
    };
  }
  const tags = post.data.tags.slice(0, 3).map((t) => `#${t}`);
  const { head, tail } = splitTitle(post.data.title);
  if (isResearch(post)) {
    return { eyebrow: ['Research'], tone: C.intel, head, tail, meta: [isoDate(post.data.date), ...tags], cve: post.data.cve?.[0] };
  }
  const d = post.data;
  return {
    eyebrow: ['Writeup', d.platform, d.difficulty],
    tone: DIFFICULTY_TONE[d.difficulty] ?? C.ember,
    head,
    tail,
    meta: [isoDate(d.date), ...tags],
    cve: d.cve?.[0],
  };
}

// Tiny hyperscript for Satori's object syntax.
type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, children?: unknown, extra: Record<string, unknown> = {}): Node => ({
  type,
  props: { style: { display: 'flex', ...style }, children, ...extra },
});

/**
 * Display size for the head (Archivo Expanded 800 ≈ 0.68em per char, ~1010px measure):
 * one line as big as possible; long heads wrap to two lines at a calmer size;
 * explicit stacked lines are sized on the longest line.
 */
function headSize(head: string | string[], hasTail: boolean): number {
  const width = 1010;
  const perChar = 0.68;
  const fit = (s: string) => width / (s.length * perChar);
  if (Array.isArray(head)) return Math.floor(Math.min(86, ...head.map(fit)));
  const max = hasTail ? 150 : 120;
  const oneLine = fit(head);
  if (oneLine >= 78) return Math.floor(Math.min(max, oneLine));
  return Math.max(54, Math.min(hasTail ? 96 : 104, Math.floor((2 * width) / (head.length * perChar * 1.08))));
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export const GET: APIRoute = async ({ props }) => {
  const card = cardFor((props as { post?: AnyPost }).post);
  const size = headSize(card.head, !!card.tail);
  const mono = { fontFamily: 'JetBrains Mono', fontWeight: 500, letterSpacing: 3, textTransform: 'uppercase' } as const;

  const eyebrow = h('div', { alignItems: 'center', gap: 14, fontSize: 22, color: C.muted, ...mono }, [
    h('div', { width: 12, height: 12, borderRadius: 999, background: card.tone, boxShadow: `0 0 18px ${card.tone}` }),
    h('div', { color: C.emberText, fontWeight: 700 }, '§'),
    h(
      'div',
      { gap: 14 },
      card.eyebrow.flatMap((part, i) => [
        ...(i ? [h('div', { color: C.lineStrong }, '·')] : []),
        h('div', { color: i === card.eyebrow.length - 1 && card.eyebrow.length > 1 ? card.tone : C.soft }, part),
      ]),
    ),
  ]);

  const tree = h('div', { position: 'relative', width: 1200, height: 630, background: C.bg, fontFamily: 'Archivo', color: C.text }, [
    h('img', { position: 'absolute', left: 0, top: 0 }, undefined, { src: gridUri, width: 1200, height: 630 }),
    h('img', { position: 'absolute', right: -170, top: 40, opacity: 0.07 }, undefined, { src: ghostUri, width: 640, height: 640 }),
    // left ember rail
    h('div', { position: 'absolute', left: 0, top: 0, width: 6, height: 630, background: C.ember }),

    h('div', { position: 'absolute', left: 0, top: 0, width: 1200, height: 630, padding: '52px 72px 50px 80px', flexDirection: 'column', justifyContent: 'space-between' }, [
      // ── top: brand + file stamp
      h('div', { alignItems: 'center', justifyContent: 'space-between' }, [
        h('div', { alignItems: 'center', gap: 16 }, [
          h('img', {}, undefined, { src: markUri, width: 56, height: 56 }),
          h('div', { fontFamily: 'Archivo Expanded', fontWeight: 900, fontSize: 30, letterSpacing: -0.6, color: C.text }, SITE.title),
        ]),
        h('div', { ...mono, fontSize: 18, color: C.muted, letterSpacing: 2.5, border: `1px solid ${C.lineStrong}`, borderRadius: 999, padding: '8px 18px' }, card.cve ?? 'Case file'),
      ]),

      // ── middle: eyebrow + title
      h('div', { flexDirection: 'column', gap: 22 }, [
        eyebrow,
        h(
          'div',
          { flexDirection: Array.isArray(card.head) ? 'column' : 'row', fontFamily: 'Archivo Expanded', fontWeight: 800, fontSize: size, lineHeight: 0.98, letterSpacing: -0.035 * size, color: C.text, maxWidth: 1040 },
          Array.isArray(card.head) ? card.head.map((line) => h('div', {}, line)) : card.head,
        ),
        ...(card.tail
          ? [h('div', { fontFamily: 'Archivo', fontWeight: 500, fontSize: Array.isArray(card.head) ? 27 : 31, lineHeight: 1.3, color: C.soft, maxWidth: 940 }, clip(card.tail, 118))]
          : []),
      ]),

      // ── bottom: ember bar + meta
      h('div', { alignItems: 'center', gap: 24 }, [
        h('div', { width: 120, height: 8, background: C.ember, borderRadius: 2 }),
        h(
          'div',
          { ...mono, fontSize: 20, letterSpacing: 2, color: C.muted, gap: 18, textTransform: 'none' },
          card.meta.flatMap((m, i) => [...(i ? [h('div', { color: C.lineStrong }, '/')] : []), h('div', {}, m)]),
        ),
      ]),
    ]),
  ]);

  const svg = await satori(tree as unknown as Parameters<typeof satori>[0], { width: 1200, height: 630, fonts: await loadFonts() });
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};

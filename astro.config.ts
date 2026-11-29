import { defineConfig, fontProviders } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { satteri } from '@astrojs/markdown-satteri';
import { SITE } from './site.config';
import { argusTheme } from './src/lib/markdown/argus-theme';
import { transformerFrames } from './src/lib/markdown/shiki-frames';
import { hastPlugins } from './src/lib/markdown/plugins';

// CI (GitHub Pages workflow) injects SITE_URL / BASE_PATH so the same repo
// works as a user site, a project site (/repo-name) or a custom domain.
const site = process.env.SITE_URL || SITE.url;
const base = process.env.BASE_PATH || SITE.base;

/** Self-hosted local font helper (files live in src/assets/fonts). */
const localFont = (
  name: string,
  cssVariable: string,
  fallbacks: string[],
  variants: { src: string; weight: string | number; style?: 'normal' | 'italic'; stretch?: string }[],
  display: 'swap' | 'optional' = 'swap',
) => ({
  provider: fontProviders.local(),
  name,
  cssVariable,
  fallbacks,
  // "swap" + Astro's metric-matched fallbacks is fine for mono/serif. Archivo
  // uses "optional": no system font can stand in for its 112–125% wide display
  // cut, so swapping late re-wraps headlines (measured CLS 0.03–0.08 on slow
  // first visits). It's preloaded, so it almost always makes the block window.
  display,
  options: {
    variants: variants.map((v) => ({
      src: [v.src],
      weight: v.weight,
      style: v.style ?? 'normal',
      ...(v.stretch ? { stretch: v.stretch } : {}),
    })) as [
      { src: [string]; weight: string | number; style: 'normal' | 'italic'; stretch?: string },
      ...{ src: [string]; weight: string | number; style: 'normal' | 'italic'; stretch?: string }[],
    ],
  },
});

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  output: 'static',

  integrations: [
    mdx(),
    // /search/ and /styleguide/ are noindex, keep them out of the sitemap too
    sitemap({ filter: (page) => !/\/(search|styleguide)\/?$/.test(new URL(page).pathname) }),
  ],

  markdown: {
    // Astro 7's default processor; our HAST plugins run after Shiki.
    processor: satteri({ hastPlugins }),
    shikiConfig: {
      theme: argusTheme,
      // `output` = plain program output, `terminal` = a shell session.
      langAlias: { output: 'plaintext', terminal: 'shellsession' },
      transformers: [transformerFrames()],
    },
  },

  fonts: [
    // Archivo variable (wght 100–900 + wdth 62–125) — display, UI and body.
    // --font-display and --font-body point at the same files; only one
    // download happens. Declaring `stretch` lets CSS `font-stretch` drive wdth.
    localFont('Archivo', '--font-display', ['Arial', 'Helvetica Neue', 'sans-serif'], [
      { src: './src/assets/fonts/archivo-var-wdth.woff2', weight: '100 900', stretch: '62% 125%' },
    ], 'optional'),
    localFont('Archivo', '--font-body', ['system-ui', 'Segoe UI', 'Roboto', 'Arial', 'sans-serif'], [
      { src: './src/assets/fonts/archivo-var-wdth.woff2', weight: '100 900', stretch: '62% 125%' },
      { src: './src/assets/fonts/archivo-var-italic.woff2', weight: '100 900', style: 'italic' },
    ], 'optional'),
    // Instrument Serif — the "voice" accent (italic), never body text.
    localFont('Instrument Serif', '--font-voice', ['Iowan Old Style', 'Georgia', 'serif'], [
      { src: './src/assets/fonts/instrument-serif-italic.woff2', weight: 400, style: 'italic' },
      { src: './src/assets/fonts/instrument-serif-regular.woff2', weight: 400 },
    ]),
    localFont('JetBrains Mono', '--font-mono', ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'], [
      { src: './src/assets/fonts/jetbrains-mono-var.woff2', weight: '100 800' },
    ]),
  ],

  build: {
    // ~22 KB gz of CSS across ~7 files was render-blocking on mobile (LCP 2.1–2.7s).
    // Inlining is CSP-safe: style-src already allows 'unsafe-inline' for Shiki.
    inlineStylesheets: 'always',
  },

  vite: {
    build: {
      // Never inline JS as data: URIs / inline <script> — keeps CSP `script-src 'self'` strict.
      assetsInlineLimit: 0,
    },
  },
});

# dark-argus — Design System v2 "Operator Dossier"

This is the source of truth for the redesign. Every agent and every component follows it.
The old neo-brutalist look (thick borders, offset shadows, tilted stickers, lime/violet, Anton + Caveat) goes away completely.

## 1. Concept

The site reads like **a red-team operator's case file.** It uses Swiss editorial precision (strict grid, hairline rules, generous whitespace, huge confident type) and console details (monospace metadata, `§` section codes, status dots, terminal panels).
It should feel calm and expensive at first glance, then reward a closer look with small details.
The Argus eye stays as the brand mark, redrawn in fine line art.

Voice in UI microcopy: terse, dry, a little cheeky ("Case file", "Next target", "Owned", "Still watching.").
Do NOT rewrite post content.

## 2. Tokens (implemented in `src/styles/tokens.css`)

### Themes
- `ops` (dark, default): `html[data-theme="ops"]`, or no attribute + dark OS
- `dossier` (light): `html[data-theme="dossier"]`, or no attribute + light OS
- `public/theme-init.js` must migrate the old stored values (`void`→`ops`, `paper`→`dossier`).

| role | ops (dark) | dossier (light) |
|---|---|---|
| `--bg` | `#0A0B0D` | `#F3F0E8` |
| `--bg-raise` | `#0F1115` | `#EEEAE0` |
| `--surface` | `#14171C` | `#FBF9F4` |
| `--surface-2` | `#1B1F26` | `#FFFFFF` |
| `--line` (hairline) | `rgb(236 233 226 / .10)` | `rgb(18 19 21 / .12)` |
| `--line-strong` | `rgb(236 233 226 / .22)` | `rgb(18 19 21 / .28)` |
| `--text` | `#ECE9E2` | `#121315` |
| `--text-soft` | `#C4C1BA` | `#33343A` |
| `--text-muted` | `#8F8C86` | `#5B5C63` |
| `--accent` (ember, fills/CTA) | `#FF5A1F` | `#FF5A1F` |
| `--accent-text` (ember as text) | `#FF6B35` | `#B93A0B` |
| `--on-accent` | `#0A0B0D` | `#0A0B0D` |
| `--intel` (info / links in meta) | `#6FD3FF` | `#036196` |
| `--phosphor` (success / owned / flag) | `#9DF26B` | `#3B7212` |
| `--warn` | `#FFC53D` | `#8A5A00` |
| `--crit` | `#FF4D6A` | `#B4123A` |
| `--spectre` (violet) | `#B79CFF` | `#5B3FD1` |
| `--code-bg` | `#07080A` | `#0D0F12` (code stays dark in both themes) |

All text-on-background pairs must pass WCAG 2.2 AA (4.5:1 body, 3:1 large/UI). Verify with a script; don't eyeball it.

Semantic accent keys (replaces the old `Accent` type in `src/lib/taxonomy.ts`):
`'ember' | 'intel' | 'phosphor' | 'warn' | 'crit' | 'spectre' | 'neutral'`
- Difficulty: easy→phosphor, medium→warn, hard→ember, insane→crit
- Category: web→intel, pwn→ember, reverse→spectre, crypto→phosphor, forensics→warn, misc→neutral
- Utility: `.tone-<key>` sets `--tone` (and `--tone-text` for the AA-safe text variant) so components use `var(--tone)`.

### Type
- **Display:** Archivo variable (wght 100–900, wdth 62–125). Headlines use `font-variation-settings`/`font-stretch` ~112–125% at weight 800–900 with tracking −0.035em. Labels and eyebrows can use the condensed width (~75%).
- **Voice accent:** Instrument Serif *italic*, for one or two human phrases per page (replaces Caveat). Never for body text.
- **Body / UI:** Archivo at 100% width, weight 400/500. Article body is 18px with line-height 1.7 and a measure of ~68ch.
- **Mono:** JetBrains Mono (existing local file), for metadata, eyebrows, code, `§` codes and kbd.
- All fonts are self-hosted woff2 in `src/assets/fonts/`, latin subset, loaded via the Astro Fonts API with local provider. No third-party font requests (GDPR + CSP `font-src 'self'`). Preload at most 2 files.
- Fluid scale: `--fs-xs .75rem` … `--fs-display: clamp(3rem, 1rem + 7.5vw, 9rem)`.

### Space / layout
- 4px base scale `--space-1…10` (same names as before).
- Container `--container: 80rem`; gutters `clamp(1rem, .5rem + 2.5vw, 2.5rem)`.
- 12-column grid utility `.grid-12`. Sections are separated by hairline rules (`border-top: 1px solid var(--line)`) and labelled with a mono section code: `§01 · Recon`.
- Radius: `--radius-sm 4px`, `--radius 8px`, `--radius-lg 14px`, `--radius-pill 999px`.
- Elevation: no offset shadows. Use surface steps and a 1px line. Hover adds `--line-strong` plus a faint ember glow on primary items: `0 0 0 1px var(--accent), 0 12px 40px -12px rgb(255 90 31 / .35)`.

### Motion
- `--ease-out: cubic-bezier(.16,1,.3,1)`, `--dur-fast 140ms`, `--dur 260ms`, `--dur-slow 600ms`.
- `.reveal`: scroll-driven fade/translate using `animation-timeline: view()` inside `@supports`. Without support (or with `prefers-reduced-motion`), it is plainly visible. Never hide content behind JS.
- Cross-document View Transitions: `@view-transition { navigation: auto; }`. A post card's title shares `view-transition-name: post-<slug>` with the post `<h1>`.
- Everything respects `prefers-reduced-motion: reduce`.

## 3. Shared components and utilities (owned by Foundation)
`.container`, `.grid-12`, `.section`, `.section-head` (with `§` code), `.eyebrow` (mono, uppercase, tracking .14em, muted, leading status dot optional), `.display`, `.voice` (Instrument Serif italic), `.btn` (`--primary` ember fill, `--ghost` hairline, `--sm`), `.chip` (pill, hairline, tone-aware), `.card` (surface, 1px line, radius, hover lift), `.kbd`, `.meta-row` (mono key/value with dotted leader), `.status-dot` (pulsing when motion is allowed), `.reveal`, `.visually-hidden`, `.skip-link`, focus ring (`outline: 2px solid var(--accent); outline-offset: 3px`).

## 4. Hook / retention patterns (owners noted)
- **Home (Homepage agent):** big display headline, a live "recon" terminal that types a short scripted sequence and lands on the latest writeup (static final state under reduced motion), real stats computed from content (no fake numbers), featured case file, kill-chain explainer, archive preview, about teaser, RSS CTA.
- **Posts (Reading agent):** reading progress bar, time-to-read, sticky TOC with active section, kill-chain stepper (`chain` frontmatter), "Next target" end card, related posts by tag overlap, copy buttons, image zoom, back-to-top.
- **Listings (Listings agent):** fast client-side filtering, counts, tone-coded difficulty, cards with chain bars, ⌘K / `/` search.

## 5. Non-negotiables
- Static output, CSP stays strict (`script-src 'self'`): no inline scripts except `type="application/ld+json"`, no third-party requests of any kind.
- JS budget is under 15 KB gzipped per page, excluding Pagefind. Prefer CSS.
- Core Web Vitals: LCP < 1.8s on slow 4G, CLS < 0.02, INP < 100ms. Images get width/height and AVIF/WebP via `astro:assets`.
- Browsers: last 2 versions of Chrome, Edge, Firefox and Safari, iOS Safari 16+, Samsung Internet. Use progressive enhancement with `@supports` for view transitions, scroll timelines and `:has()`.
- Devices: no horizontal scroll from 320px to 2560px. Touch targets ≥ 44px. Hover effects go inside `@media (hover:hover)`. Use `dvh` with a `vh` fallback, safe-area insets on fixed UI, and test print styles for posts.
- WCAG 2.2 AA: landmarks, skip link, visible focus, `forced-colors` support, alt text, no information carried by color alone.
- `npm run build` (which includes `astro check`) passes with 0 errors.
- Never `git push`. Pushing `main` deploys production.

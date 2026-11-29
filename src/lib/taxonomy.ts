/**
 * Writeup taxonomy + the semantic tone each value is drawn with.
 *
 * Tones map 1:1 to CSS utilities in src/styles/system.css:
 *   class="tone-intel"  →  sets --tone (fills, dots, borders) and
 *                          --tone-text (AA-safe text colour) for that subtree.
 * Use `toneClass(accent)` to get the class name.
 */
export const CATEGORIES = ['web', 'pwn', 'reverse', 'crypto', 'forensics', 'misc'] as const;
export const DIFFICULTIES = ['easy', 'medium', 'hard', 'insane'] as const;
export type Category = (typeof CATEGORIES)[number];
export type Difficulty = (typeof DIFFICULTIES)[number];

/** Semantic accent keys (DESIGN.md §2). */
export const ACCENTS = ['ember', 'intel', 'phosphor', 'warn', 'crit', 'spectre', 'neutral'] as const;
export type Accent = (typeof ACCENTS)[number];

export const DIFFICULTY_ACCENT: Record<Difficulty, Accent> = {
  easy: 'phosphor',
  medium: 'warn',
  hard: 'ember',
  insane: 'crit',
};

/** 1–4, for difficulty meters ("▮▮▯▯"). Never convey difficulty by colour alone. */
export const DIFFICULTY_LEVEL: Record<Difficulty, 1 | 2 | 3 | 4> = {
  easy: 1,
  medium: 2,
  hard: 3,
  insane: 4,
};

export const CATEGORY_ACCENT: Record<Category, Accent> = {
  web: 'intel',
  pwn: 'ember',
  reverse: 'spectre',
  crypto: 'phosphor',
  forensics: 'warn',
  misc: 'neutral',
};

/** "tone-ember" etc. — the CSS utility for an accent. */
export const toneClass = (accent: Accent) => `tone-${accent}` as const;

/**
 * Stable accent for arbitrary strings (tags, platforms). `crit` is left out
 * on purpose: red reads as "danger" and would make random tags look alarming.
 */
const ROTATION: Accent[] = ['intel', 'phosphor', 'ember', 'spectre', 'warn'];
export function accentFor(value: string): Accent {
  let h = 0;
  for (const ch of value) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return ROTATION[h % ROTATION.length]!;
}

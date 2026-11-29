/**
 * Link kill-chain steps (frontmatter `chain`) to the post's headings.
 *
 * Each step is scored against every h2/h3 by shared "significant" words
 * from its phase + label (plus a few phase synonyms, so "Recon" can find
 * "Information Gathering"). Words match exactly, or by a long-enough prefix
 * ("kerberoast" ↔ "kerberoasting"); rare words count more than common ones. Steps are matched in order:
 * a step may only point at the same heading as the previous step or a later
 * one, which kills most false positives ("domain" in an early heading).
 * No match → no link. Build-time only; nothing ships to the browser.
 */
import type { MarkdownHeading } from 'astro';

export interface ChainStep {
  phase: string;
  label: string;
}

const STOP = new Set(
  `the and with into from that this than then them they their there its it's his her our your you are was were has
  have had not but for via all both every each any some one two who what when where why how let lets get gets got
  make makes made run runs ran new old just only also over under onto off out about after before again still very
  much many most more less few own same such can will would could should may might must does did doing done here
  enough low high big bigger small last first next plain fall falls works work hits hit feeds feed so is be as at
  of on to in by or an a my me i it we us`
    .split(/\s+/)
    .filter(Boolean),
);

/** Extra words a phase name implies. */
const PHASE_HINTS: Record<string, string[]> = {
  recon: ['recon', 'reconnaissance', 'enumeration', 'information', 'gathering', 'scan', 'nmap'],
  enumeration: ['enumeration', 'enumerate', 'bloodhound'],
  'initial access': ['foothold', 'initial'],
  foothold: ['foothold', 'initial'],
  'privilege escalation': ['privesc', 'escalation', 'escalate'],
  escalation: ['escalation', 'escalate'],
  'credential access': ['credential', 'credentials', 'dump'],
  'lateral movement': ['lateral', 'pivot'],
  'domain admin': ['dcsync'],
  'domain dominance': ['dcsync', 'krbtgt'],
  exploit: ['exploit', 'exploitation'],
  exploitation: ['exploit', 'exploitation'],
  flag: ['flag'],
};

function words(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !STOP.has(w) && (w.length >= 3 || /\d/.test(w)));
}

/** Exact, or a prefix covering ≥ 60% of the longer word ("crack" ↔ "cracking", not "print" ↔ "printnightmare"). */
const same = (a: string, b: string) => {
  if (a === b) return true;
  const [s, l] = a.length < b.length ? [a, b] : [b, a];
  return s.length >= 5 && s.length / l.length >= 0.6 && l.startsWith(s);
};

/** Real words that are too common in AD/CTF writeups to identify a section alone. */
const GENERIC = new Set(
  `domain admin admins administrator user users share shares password passwords key keys local system session
  sessions hash hashes service account accounts block blocks root server shell access`.split(/\s+/),
);

/**
 * Returns one slug (or undefined) per step, in step order.
 * Score = Σ over matched words of  rarity (1 / number of headings containing
 * the word) × emphasis (the first two words of a label weigh 1.5×).
 */
export function matchChain(steps: ChainStep[], headings: MarkdownHeading[]): (string | undefined)[] {
  const hs = headings.filter((h) => h.depth >= 2 && h.depth <= 4).map((h) => ({ slug: h.slug, w: words(h.text) }));
  const df = (w: string) => hs.filter((h) => h.w.some((x) => same(w, x))).length || 1;
  let floor = 0;
  return steps.map((step) => {
    const want = new Map<string, number>();
    const add = (w: string, weight: number) => {
      if (GENERIC.has(w)) return;
      want.set(w, Math.max(want.get(w) ?? 0, weight / df(w)));
    };
    words(step.label).forEach((w, i) => add(w, i < 2 ? 1.5 : 1));
    words(step.phase).forEach((w) => add(w, 1));
    (PHASE_HINTS[step.phase.toLowerCase()] ?? []).forEach((w) => add(w, 1));

    let best = -1;
    let bestScore = 0.7; // threshold: one rare-ish word, or several weak ones
    for (let i = floor; i < hs.length; i++) {
      let score = 0;
      for (const [w, weight] of want) if (hs[i]!.w.some((h) => same(w, h))) score += weight;
      if (score > bestScore + 1e-9) {
        bestScore = score;
        best = i;
      }
    }
    if (best < 0) return undefined;
    floor = best;
    return hs[best]!.slug;
  });
}

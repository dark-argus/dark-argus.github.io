/**
 * Homepage copy + the small build-time helpers that turn the content
 * collections into homepage numbers. Personal info lives in site.config.ts;
 * everything here is either microcopy or derived from real frontmatter.
 */
import type { Writeup } from '@/lib/posts';

/* ---- hero ------------------------------------------------------------- */
export const HERO = {
  /** Display headline, one array item per line. The eye mark follows the last line. */
  lines: ['A hundred eyes.', 'One way in.'],
  /** The single Instrument Serif phrase in the hero. */
  voice: 'I find it, then I write it down.',
  lede: "Writeups from the boxes, labs and CTFs I've owned: Active Directory chains, borrowed C2, lattice attacks. The dead ends stay in.",
  primary: 'Read the latest case file',
  secondary: 'Browse all writeups',
} as const;

/* ---- § the chain -------------------------------------------------------- */
export type StageKey = 'recon' | 'foothold' | 'escalate' | 'own' | 'report';

export const STAGES: { key: StageKey; name: string; body: string; match?: RegExp }[] = [
  {
    key: 'recon',
    name: 'Recon',
    body: 'Map the surface and read whatever was left lying around. Most boxes confess early.',
    match: /recon|enum|scan|discover/i,
  },
  {
    key: 'foothold',
    name: 'Foothold',
    body: 'Turn the one weak thing into a working shell, a session or a solved block.',
    match: /initial|foothold|access|weak|exploit|entry/i,
  },
  {
    key: 'escalate',
    name: 'Escalate',
    body: 'Climb: privileges, credentials, the next host over. Repeat until the ceiling runs out.',
    match: /privilege|escalat|uac|credential|lateral|pivot|movement/i,
  },
  {
    key: 'own',
    name: 'Own',
    body: 'Domain Admin, krbtgt, root or the flag. Proof that the chain held.',
    match: /domain|admin|dominance|flag|root|own|system/i,
  },
  {
    key: 'report',
    name: 'Report',
    body: 'Write the whole thing up, dead ends included, so the next person gets there faster.',
  },
];

export interface StageHit {
  phase: string;
  label: string;
  post: Writeup;
}

/** Sort each writeup's real `chain` steps into the five homepage stages. */
export function bucketChains(writeups: Writeup[]): Record<StageKey, StageHit[]> {
  const out: Record<StageKey, StageHit[]> = { recon: [], foothold: [], escalate: [], own: [], report: [] };
  for (const post of writeups) {
    for (const step of post.data.chain ?? []) {
      // check in reverse so "Domain Admin" lands in Own, not Foothold ("access")
      const stage = [...STAGES].reverse().find((s) => s.match?.test(step.phase));
      if (stage) out[stage.key].push({ ...step, post });
    }
  }
  return out;
}

/**
 * One example per stage, preferring a different writeup for each stage so the
 * explainer quotes the whole archive rather than one box five times.
 */
export function pickExamples(buckets: Record<StageKey, StageHit[]>): Partial<Record<StageKey, StageHit>> {
  const used = new Map<string, number>();
  const picks: Partial<Record<StageKey, StageHit>> = {};
  for (const { key } of STAGES) {
    const hits = buckets[key];
    if (!hits.length) continue;
    const best = [...hits].sort((a, b) => (used.get(a.post.id) ?? 0) - (used.get(b.post.id) ?? 0))[0]!;
    used.set(best.post.id, (used.get(best.post.id) ?? 0) + 1);
    picks[key] = best;
  }
  return picks;
}

/** "Puppet — HTB Mini Pro Lab Writeup (…)" → "Puppet". */
export const shortTitle = (title: string) => title.split(/\s+[—–-]\s+/)[0]!.trim();

/* ---- stats -------------------------------------------------------------- */
export function homeStats(writeups: Writeup[]) {
  const platforms = new Set(writeups.map((w) => w.data.platform.toLowerCase()));
  const cves = new Set(writeups.flatMap((w) => w.data.cve ?? []));
  const steps = writeups.reduce((n, w) => n + (w.data.chain?.length ?? 0), 0);
  const newest = writeups[0]?.data.date;
  return { writeups: writeups.length, platforms: platforms.size, cves: cves.size, steps, newest };
}

/* ---- trust + faq ------------------------------------------------------- */
export const ETHICS_LINE =
  'Labs, CTFs and authorized targets only. Anything real goes to the vendor first and is published after the fix.';

export const FAQ: { q: string; a: string }[] = [
  {
    q: 'What do you cover?',
    a: 'Lab, HTB and CTF writeups: Active Directory attack chains, web, pwn, reverse engineering, crypto and forensics, plus the occasional CVE.',
  },
  {
    q: 'Do you track visitors?',
    a: 'No. No analytics, no cookies, no third-party scripts, no fonts from someone else’s CDN. The watcher does not watch you.',
  },
  {
    q: 'How do I follow along?',
    a: 'Add the RSS feed to any reader. No accounts, no newsletter gate, no pop-up asking for your email.',
  },
  {
    q: 'Can I suggest a box or a topic?',
    a: 'Yes. The contact details are on the about page. No promises on timing.',
  },
];

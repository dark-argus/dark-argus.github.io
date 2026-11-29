/**
 * Collection helpers: one place for "published, sorted, with URL".
 * Drafts are visible in `astro dev` and excluded from production builds.
 */
import { getCollection, type CollectionEntry } from 'astro:content';
import type { Accent } from './taxonomy';

export type Research = CollectionEntry<'research'>;
export type Writeup = CollectionEntry<'writeups'>;
export type AnyPost = Research | Writeup;

const visible = (p: AnyPost) => import.meta.env.DEV || !p.data.draft;
const newestFirst = (a: AnyPost, b: AnyPost) => b.data.date.valueOf() - a.data.date.valueOf();

export async function getResearch(): Promise<Research[]> {
  return (await getCollection('research', visible)).sort(newestFirst);
}

export async function getWriteups(): Promise<Writeup[]> {
  return (await getCollection('writeups', visible)).sort(newestFirst);
}

export async function getAllPosts(): Promise<AnyPost[]> {
  return [...(await getResearch()), ...(await getWriteups())].sort(newestFirst);
}

/** Base-relative URL of a post, e.g. "/research/some-slug/". */
export function postPath(p: AnyPost): string {
  return `/${p.collection}/${p.id}/`;
}

export const isResearch = (p: AnyPost): p is Research => p.collection === 'research';

/** "SEP 12, 2026" style used across cards and meta lines. */
export function formatDate(d: Date): string {
  return d
    .toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: '2-digit', timeZone: 'UTC' })
    .toUpperCase();
}

/** ISO yyyy-mm-dd for <time datetime> and timelines. */
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);

/** Unique sorted tag list with counts. */
export function tagCounts(posts: AnyPost[]): { tag: string; count: number }[] {
  const m = new Map<string, number>();
  for (const p of posts) for (const t of p.data.tags) m.set(t, (m.get(t) ?? 0) + 1);
  return [...m].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/**
 * Map free-text disclosure events to short stage labels for compact
 * displays (homepage featured card). Falls back to the event's date.
 */
export function disclosureStages(events: { date: Date; event: string }[] = []) {
  const rules: [RegExp, string, Accent][] = [
    [/report|notif|contact/i, 'Reported', 'intel'],
    [/ack|confirm|reproduc|triag/i, 'Acknowledged', 'warn'],
    [/fix|patch|release|ship|mitigat/i, 'Fixed', 'phosphor'],
    [/publish|disclos/i, 'Published', 'ember'],
  ];
  return events.map((e): { label: string; accent: Accent; title: string } => {
    const hit = rules.find(([re]) => re.test(e.event));
    return hit
      ? { label: hit[1], accent: hit[2], title: `${isoDate(e.date)} — ${e.event}` }
      : { label: formatDate(e.date), accent: 'neutral', title: e.event };
  });
}

/**
 * Minutes to read, from the raw Markdown body (works on listings without
 * rendering each post): words / 230, rounded, minimum 1.
 * Use this everywhere so cards and post headers always agree.
 */
export function readingTime(entry: AnyPost): number {
  const words = (entry.body ?? '').match(/\S+/g)?.length ?? 0;
  return Math.max(1, Math.round(words / 230));
}

/** @deprecated use `readingTime` (kept so older components keep building). */
export const readingMinutes = readingTime;

/**
 * Up to `n` related posts for `entry`, best first:
 *   1. most shared tags, 2. same writeup category, 3. newest.
 * `entry` itself (and drafts, if `all` came from the helpers above) are excluded.
 */
export function relatedPosts(entry: AnyPost, all: AnyPost[], n = 3): AnyPost[] {
  const tags = new Set(entry.data.tags);
  const category = entry.collection === 'writeups' ? entry.data.category : undefined;
  return all
    .filter((p) => !(p.collection === entry.collection && p.id === entry.id))
    .map((p) => ({
      p,
      overlap: p.data.tags.reduce((k, t) => k + (tags.has(t) ? 1 : 0), 0),
      sameCat: category !== undefined && p.collection === 'writeups' && p.data.category === category ? 1 : 0,
    }))
    .sort((a, b) => b.overlap - a.overlap || b.sameCat - a.sameCat || b.p.data.date.valueOf() - a.p.data.date.valueOf())
    .slice(0, Math.max(0, n))
    .map((x) => x.p);
}

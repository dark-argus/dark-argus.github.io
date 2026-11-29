/**
 * robots.txt — everything public is crawlable except the search UI (thin,
 * query-driven pages) and the internal styleguide.
 *
 * AI crawlers: allowed by default, like every other crawler. To opt out of
 * AI-training crawlers, set BLOCK_AI_TRAINING = true. That adds a Disallow
 * block for the documented training user agents. (robots.txt is a request,
 * not an access control. Well-behaved crawlers honour it.)
 */
import type { APIContext } from 'astro';
import { withBase } from '@/lib/url';

/** Owner's choice. false = AI crawlers treated like any other crawler. */
const BLOCK_AI_TRAINING = false;

/** Crawlers that collect content for model training (not search/answer bots that cite and link back). */
const AI_TRAINING_AGENTS = [
  'GPTBot', // OpenAI training
  'ClaudeBot', // Anthropic training
  'anthropic-ai',
  'Google-Extended', // Gemini training (does not affect Google Search)
  'Applebot-Extended', // Apple AI training (does not affect Applebot search)
  'CCBot', // Common Crawl
  'Meta-ExternalAgent',
  'Bytespider',
  'Amazonbot',
  'cohere-training-data-crawler',
];

export function GET({ site }: APIContext) {
  const sitemap = new URL(withBase('/sitemap-index.xml'), site ?? 'http://localhost:4321');
  const lines = [
    'User-agent: *',
    'Allow: /',
    `Disallow: ${withBase('/search/')}`,
    `Disallow: ${withBase('/styleguide/')}`,
    '',
  ];
  if (BLOCK_AI_TRAINING) {
    for (const ua of AI_TRAINING_AGENTS) lines.push(`User-agent: ${ua}`);
    lines.push('Disallow: /', '');
  } else {
    lines.push(
      '# AI-training crawlers are currently allowed (same rules as above).',
      `# To opt out, set BLOCK_AI_TRAINING in src/pages/robots.txt.ts. It would add:`,
      ...AI_TRAINING_AGENTS.map((ua) => `#   User-agent: ${ua}`),
      '#   Disallow: /',
      '',
    );
  }
  lines.push(`Sitemap: ${sitemap}`, '');
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

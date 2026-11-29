/**
 * RFC 9116 security.txt, generated from site.config.ts.
 *   - Contact + Expires are REQUIRED (Expires must be < 1 year ahead: bump
 *     SITE.disclosure.securityTxtExpires yearly).
 *   - Policy points at the disclosure section of /legal/.
 * Served at /.well-known/security.txt (the RFC location).
 */
import type { APIContext } from 'astro';
import { SITE } from '~site';
import { withBase } from '@/lib/url';

export function GET({ site }: APIContext) {
  const abs = (p: string) => new URL(withBase(p), site ?? 'http://localhost:4321').toString();
  const expires = new Date(SITE.disclosure.securityTxtExpires);
  if (import.meta.env.PROD && expires.getTime() < Date.now()) {
    console.warn(`[security.txt] Expires (${expires.toISOString()}) is in the past. Bump SITE.disclosure.securityTxtExpires.`);
  }
  const body = [
    `# Security contact for ${new URL(SITE.url).host}. See ${abs('/legal/#disclosure')}`,
    `Contact: ${SITE.disclosure.contact}`,
    `Expires: ${expires.toISOString()}`,
    `Preferred-Languages: ${SITE.locale}`,
    `Canonical: ${abs('/.well-known/security.txt')}`,
    `Policy: ${abs('/legal/#disclosure')}`,
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

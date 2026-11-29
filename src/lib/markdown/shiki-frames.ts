/**
 * Shiki transformer: tags every block as source code or a terminal session
 * and prepares terminal lines for styling and copying.
 *
 *   ```go title="auth/session.go"   → data-kind="code",     data-title
 *   ```console / ```terminal        → data-kind="terminal": prompts are split
 *                                      into <span class="prompt">, command
 *                                      lines get .cmd, everything else .out
 *   ```output                       → data-kind="terminal", all lines .out
 *   ```bash {2,4-5}                 → lines 2, 4 and 5 get .hl (highlighted)
 *
 * A ```bash / ```sh block whose FIRST line is a pasted Exegol-style prompt
 * ("[May 15, 2026 - 11:20:56 (IST)] exegol-neuron MartiniAD # nxc …") is a
 * session transcript, not a script, so it is treated as a terminal too.
 *
 * Prompts and output lines carry data-nocopy, so the copy button copies just
 * the commands (see scripts/copy.ts). The frame + buttons are added
 * afterwards by plugins.ts.
 */
import type { ShikiTransformer } from 'shiki';
import type { Element, ElementContent } from 'hast';

export const TERMINAL_LANGS = new Set(['console', 'shellsession', 'shell-session', 'sh-session', 'terminal', 'output']);
const SHELL_LANGS = new Set(['bash', 'sh', 'shell', 'zsh']);

/**
 * Prompt prefixes, in order:
 *   "[ctx] [May 15 …] host dir # "     Exegol / custom bracketed prompts
 *   "user@host:~$ ", "$ ", "# "         POSIX shells
 *   ">>> ", "PS C:\> "                  Python, PowerShell
 */
const EXEGOL = String.raw`(?:\[[^\]\n]*\]\s*){1,3}[\w.-]+\s+[^\s#$]+\s+(?=[#$]\s)`;
const PROMPT = new RegExp(String.raw`^(?:${EXEGOL}|[\w.-]+@[\w.-]+(?::[^$#\n]*)?)?(?:\$|#|>>>|PS [^>\n]*>)\s`);
const EXEGOL_FIRST_LINE = new RegExp(String.raw`^${EXEGOL}[#$]\s`);

const textOf = (n: ElementContent): string =>
  n.type === 'text' ? n.value : n.type === 'element' ? n.children.map(textOf).join('') : '';

function addClass(el: Element, cls: string) {
  const cur = el.properties.class;
  el.properties.class = [cur, cls].filter(Boolean).join(' ');
}

/** Remove the first `len` characters of visible text from a line. */
function stripLeading(line: Element, len: number): void {
  let left = len;
  const walk = (children: ElementContent[]) => {
    for (let i = 0; i < children.length && left > 0; i++) {
      const child = children[i]!;
      if (child.type === 'text') {
        const take = Math.min(left, child.value.length);
        child.value = child.value.slice(take);
        left -= take;
      } else if (child.type === 'element') {
        walk(child.children);
      }
    }
  };
  walk(line.children);
}

/** "{1,3-5}" in the fence meta → Set {1,3,4,5} (1-based). */
function highlightSet(raw: string): Set<number> {
  const out = new Set<number>();
  const m = /\{([\d,\s-]+)\}/.exec(raw);
  if (!m) return out;
  for (const part of m[1]!.split(',')) {
    const [a, b] = part.split('-').map((n) => parseInt(n, 10));
    if (!a) continue;
    for (let i = a; i <= (b && b >= a ? b : a); i++) out.add(i);
  }
  return out;
}

export function transformerFrames(): ShikiTransformer {
  /** Per-block state; set in preprocess(), read by the later hooks. */
  let terminal = false;
  let allOutput = false;

  return {
    name: 'argus:frames',
    preprocess(code) {
      const lang = String(this.options.lang ?? 'plaintext').toLowerCase();
      allOutput = lang === 'output';
      terminal = TERMINAL_LANGS.has(lang) || (SHELL_LANGS.has(lang) && EXEGOL_FIRST_LINE.test(code.trimStart()));
    },
    pre(node) {
      const lang = String(this.options.lang ?? 'plaintext').toLowerCase();
      const raw = (this.options.meta as { __raw?: string } | undefined)?.__raw ?? '';
      const title = /title=(["'])(.*?)\1/.exec(raw)?.[2];
      node.properties.dataLang = lang;
      node.properties.dataKind = terminal ? 'terminal' : 'code';
      if (title) node.properties.dataTitle = title;
      // Shiki's inline background/overflow would fight code.css.
      delete node.properties.style;
    },
    code(node) {
      const raw = (this.options.meta as { __raw?: string } | undefined)?.__raw ?? '';
      const hl = highlightSet(raw);
      let n = 0;
      let continuing = false; // previous command ended with "\"

      for (const line of node.children) {
        if (line.type !== 'element') continue;
        n++;
        if (hl.has(n)) addClass(line, 'hl');
        if (!terminal) continue;
        const text = textOf(line);

        if (allOutput) {
          addClass(line, 'out'); // pure output: copy keeps it (there's nothing else)
          continue;
        }
        if (continuing) {
          addClass(line, 'cmd');
          continuing = /\\\s*$/.test(text);
          continue;
        }
        const m = PROMPT.exec(text);
        if (m) {
          stripLeading(line, m[0].length);
          line.children.unshift({
            type: 'element',
            tagName: 'span',
            properties: { class: 'prompt', dataNocopy: '' },
            children: [{ type: 'text', value: m[0] }],
          });
          addClass(line, 'cmd');
          continuing = /\\\s*$/.test(text);
        } else {
          addClass(line, 'out');
          line.properties.dataNocopy = '';
        }
      }
    },
  };
}

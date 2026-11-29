/**
 * Copy-to-clipboard for any <button data-copy="text"> or
 * <button data-copy-target="css selector">, plus the code-block Wrap toggle.
 * Buttons ship `hidden` and are revealed here, so no-JS visitors never see a
 * dead control. Results are announced through one polite live region.
 * Used by code blocks, the "Copy link" share button and the RSS card.
 */
const live = document.createElement('div');
live.className = 'visually-hidden';
live.setAttribute('aria-live', 'polite');
live.setAttribute('role', 'status');
document.body.append(live);

const say = (msg: string) => {
  live.textContent = '';
  // new text node on the next frame so repeated messages are re-announced
  requestAnimationFrame(() => (live.textContent = msg));
};

function textFor(btn: HTMLButtonElement): string {
  if (btn.dataset.copy) return btn.dataset.copy;
  const sel = btn.dataset.copyTarget;
  const scope = btn.closest('[data-copy-scope]') ?? document;
  const el = sel ? scope.querySelector<HTMLElement>(sel) : null;
  if (!el) return '';
  // Terminal blocks: skip prompts / output marked data-nocopy.
  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('[data-nocopy]').forEach((n) => n.remove());
  let text = clone.textContent ?? '';
  // Removed output lines leave blank lines behind.
  if (el.closest('.code-frame--terminal')) text = text.split('\n').filter((l) => l.trim()).join('\n');
  return text.replace(/\n$/, '');
}

for (const btn of document.querySelectorAll<HTMLButtonElement>('button[data-copy], button[data-copy-target]')) {
  if (!navigator.clipboard) break;
  btn.hidden = false;
  const idle = btn.textContent?.trim() || 'Copy';
  let timer = 0;
  btn.addEventListener('click', async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(textFor(btn));
      btn.textContent = 'Copied';
      btn.dataset.state = 'copied';
      say(btn.dataset.copyDone ?? 'Copied to clipboard');
    } catch {
      btn.textContent = 'Failed';
      say('Copy failed. Select the text and press Ctrl+C.');
    }
    timer = window.setTimeout(() => {
      btn.textContent = idle;
      delete btn.dataset.state;
    }, 1800);
  });
}

/* Wrap toggle: only offered on blocks that actually overflow. */
const wraps = [...document.querySelectorAll<HTMLButtonElement>('.code-wrap')];
const refresh = () => {
  for (const btn of wraps) {
    const frame = btn.closest<HTMLElement>('.code-frame');
    const pre = frame?.querySelector('pre');
    if (!frame || !pre) continue;
    btn.hidden = !frame.hasAttribute('data-wrap') && pre.scrollWidth <= pre.clientWidth + 1;
  }
};
for (const btn of wraps) {
  btn.addEventListener('click', () => {
    const frame = btn.closest<HTMLElement>('.code-frame');
    if (!frame) return;
    const on = !frame.hasAttribute('data-wrap');
    frame.toggleAttribute('data-wrap', on);
    btn.setAttribute('aria-pressed', String(on));
  });
}
if (wraps.length) {
  refresh();
  let t = 0;
  window.addEventListener('resize', () => {
    clearTimeout(t);
    t = window.setTimeout(refresh, 150);
  });
  // fonts can change widths after first paint
  document.fonts?.ready.then(refresh);
}

export {}; // module scope (keeps top-level names private)

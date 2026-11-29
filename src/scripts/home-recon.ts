/**
 * Homepage recon terminal: replays the finished session that is already in
 * the HTML. Progressive enhancement only:
 *   - no JS / reduced motion / no IntersectionObserver → nothing happens,
 *     the static final state stays on screen;
 *   - it only toggles `visibility` (via classes), and typed text keeps its
 *     untyped remainder in the DOM as an invisible ghost, so every line keeps
 *     its final box → zero layout shift;
 *   - starts when the terminal is on screen, pauses while the tab is hidden.
 */
const motionOK = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

const visible = () =>
  new Promise<void>((resolve) => {
    if (!document.hidden) return resolve();
    const on = () => {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', on);
      resolve();
    };
    document.addEventListener('visibilitychange', on);
  });

/** setTimeout that doesn't advance while the tab is in the background. */
async function wait(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
  await visible();
}

/** Split [data-text] into typed + ghost spans; returns a typer. */
function prepType(line: HTMLElement) {
  const target = line.querySelector<HTMLElement>('[data-text]');
  if (!target) return async () => {};
  const text = target.textContent ?? '';
  const typed = document.createElement('span');
  const ghost = document.createElement('span');
  ghost.className = 'ghost';
  ghost.textContent = text;
  // zero-width caret (negative margin) so it never pushes text around
  const caret = document.createElement('span');
  caret.className = 'caret type-caret';
  target.replaceChildren(typed, ghost);
  return async () => {
    target.insertBefore(caret, ghost);
    for (let i = 1; i <= text.length; i++) {
      typed.textContent = text.slice(0, i);
      ghost.textContent = text.slice(i);
      await wait(16 + Math.random() * 30);
    }
    await wait(200);
    caret.remove();
  };
}

async function play(term: HTMLElement) {
  const body = term.querySelector<HTMLElement>('.recon-body');
  if (!body) return;
  const show = (el: Element) => el.classList.add('is-shown');

  for (const el of body.children) {
    if (!(el instanceof HTMLElement)) continue;
    if (el.matches('[data-type]')) {
      const type = typers.get(el);
      show(el);
      await wait(200);
      await type?.();
      await wait(240);
    } else if (el.matches('.phases')) {
      for (const li of el.querySelectorAll('[data-phase]')) {
        show(li);
        await wait(li.classList.contains('is-last') ? 520 : 150 + Math.random() * 190);
        li.classList.add('is-done');
        await wait(60);
      }
      await wait(200);
    } else {
      show(el);
      await wait(el.matches('a') ? 260 : 160);
    }
  }
  term.dataset.played = '';
}

const typers = new WeakMap<Element, () => Promise<void>>();

if (motionOK && 'IntersectionObserver' in window) {
  for (const term of document.querySelectorAll<HTMLElement>('[data-recon]')) {
    // Already scrolled past? Leave the finished state alone (data-played also
    // lifts the pre-paint hiding in ReconTerminal.astro).
    if (term.getBoundingClientRect().bottom < 0) {
      term.dataset.played = '';
      continue;
    }
    for (const line of term.querySelectorAll<HTMLElement>('[data-type]')) typers.set(line, prepType(line));
    term.classList.add('is-armed');

    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        void play(term);
      },
      { threshold: 0.35 },
    );
    io.observe(term);
  }
}

export {}; // module scope

/**
 * Small post-page behaviours:
 *  - reading-progress fallback for browsers without scroll-driven animations
 *    (the CSS version in PostLayout needs no JS at all)
 *  - the floating pill's "Contents" opens the mobile <details> TOC
 *  - printing expands every <details> so nothing is lost on paper
 */
const bar = document.querySelector<HTMLElement>('.read-progress');
const body = document.querySelector<HTMLElement>('.post .prose');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

if (bar && body && !CSS.supports('animation-timeline: scroll()') && !reduce.matches) {
  bar.dataset.js = '';
  const fill = bar.firstElementChild as HTMLElement;
  let queued = false;
  const paint = () => {
    queued = false;
    const r = body.getBoundingClientRect();
    const span = r.height - window.innerHeight;
    const p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : r.top < 0 ? 1 : 0;
    fill.style.setProperty('--read', p.toFixed(4));
  };
  const queue = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(paint);
    }
  };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue, { passive: true });
  paint();
}

const contents = document.querySelector<HTMLDetailsElement>('details#contents');
for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-open-contents]')) {
  if (!contents) {
    a.hidden = true;
    continue;
  }
  a.addEventListener('click', () => {
    contents.open = true;
    // focus the summary so keyboard/AT users land inside the list
    requestAnimationFrame(() => contents.querySelector('summary')?.focus({ preventScroll: true }));
  });
}

// Print: open every <details> (exploit cheatsheets) and restore afterwards.
let reopened: HTMLDetailsElement[] = [];
window.addEventListener('beforeprint', () => {
  reopened = [...document.querySelectorAll<HTMLDetailsElement>('.prose details:not([open])')];
  reopened.forEach((d) => (d.open = true));
});
window.addEventListener('afterprint', () => {
  reopened.forEach((d) => (d.open = false));
  reopened = [];
});

export {}; // module scope (keeps top-level names private)

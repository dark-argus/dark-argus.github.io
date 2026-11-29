/**
 * TOC scroll-spy: marks the section being read with aria-current="location"
 * in every [data-toc] (desktop rail + mobile "Contents").
 * A heading is "current" once it has scrolled above the top ~third of the
 * viewport. The rail also keeps the active link scrolled into its own view.
 */
const tocs = [...document.querySelectorAll<HTMLElement>('[data-toc]')];
const links = tocs.flatMap((t) => [...t.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')]);
const ids = [...new Set(links.map((a) => decodeURIComponent(a.hash.slice(1))))];
const headings = ids.map((id) => document.getElementById(id)).filter((h): h is HTMLElement => !!h);
const rail = document.querySelector<HTMLElement>('.toc--rail');

let ticking = false;
let current = '';

function update() {
  ticking = false;
  const line = window.innerHeight * 0.3;
  let active = '';
  for (const h of headings) {
    if (h.getBoundingClientRect().top <= line) active = h.id;
    else break;
  }
  // At the very bottom, the last section wins even if it's short.
  if (active && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
    active = headings.at(-1)?.id ?? active;
  }
  if (active === current) return;
  current = active;
  for (const a of links) {
    if (decodeURIComponent(a.hash.slice(1)) === active) {
      a.setAttribute('aria-current', 'location');
      // keep the active entry visible inside the (scrollable) rail
      if (rail && rail.contains(a) && rail.scrollHeight > rail.clientHeight) {
        const r = a.getBoundingClientRect();
        const box = rail.getBoundingClientRect();
        if (r.top < box.top || r.bottom > box.bottom) rail.scrollTop += r.top - box.top - box.height / 3;
      }
    } else a.removeAttribute('aria-current');
  }
}

if (headings.length) {
  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
}

// Close the mobile "Contents" after choosing a section.
for (const d of document.querySelectorAll<HTMLDetailsElement>('details[data-toc]')) {
  d.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a')) d.open = false;
  });
}

export {}; // module scope (keeps top-level names private)

/**
 * Backdrop lens: an ember spotlight that trails a mouse pointer across the
 * topographic map (components/Backdrop.astro).
 *
 * Mouse only, and off under prefers-reduced-motion. The lens moves one way
 * and its contents move the opposite way, both by transform, so the lit
 * contours stay registered to the static map and nothing repaints.
 */
const lens = document.querySelector<HTMLElement>('[data-lens]');
const inner = lens?.firstElementChild as HTMLElement | null;

if (lens && inner) {
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const box = lens.parentElement as HTMLElement;

  let x = 0;
  let y = 0;
  let tx = 0;
  let ty = 0;
  let raf = 0;
  let live = false;
  let on = false;

  const size = () => {
    inner.style.width = `${box.clientWidth}px`;
    inner.style.height = `${box.clientHeight}px`;
  };

  const place = () => {
    const r = lens.offsetWidth / 2;
    lens.style.transform = `translate3d(${x - r}px, ${y - r}px, 0)`;
    inner.style.transform = `translate3d(${r - x}px, ${r - y}px, 0)`;
  };

  // ease toward the pointer: the lens lags slightly, which reads as weight
  const tick = () => {
    x += (tx - x) * 0.16;
    y += (ty - y) * 0.16;
    place();
    raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.4 ? requestAnimationFrame(tick) : 0;
  };

  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    tx = e.clientX;
    ty = e.clientY;
    if (!live) {
      x = tx;
      y = ty;
      place();
      live = true;
      lens.classList.add('is-live');
    }
    if (!raf) raf = requestAnimationFrame(tick);
  };

  const hide = () => {
    live = false;
    lens.classList.remove('is-live');
  };

  const sync = () => {
    const want = fine.matches && !calm.matches;
    if (want === on) return;
    on = want;
    if (on) {
      size();
      addEventListener('pointermove', move, { passive: true });
      addEventListener('resize', size, { passive: true });
      document.documentElement.addEventListener('pointerleave', hide);
      addEventListener('blur', hide);
    } else {
      removeEventListener('pointermove', move);
      removeEventListener('resize', size);
      document.documentElement.removeEventListener('pointerleave', hide);
      removeEventListener('blur', hide);
      hide();
    }
  };

  sync();
  fine.addEventListener('change', sync);
  calm.addEventListener('change', sync);
}

/**
 * Progressive enhancement for the nav (works fine without it):
 *  - mobile <details> menu closes on Esc (focus back to its toggle),
 *    on outside click, and after choosing a link
 *  - the search hint shows "Ctrl K" off Apple platforms
 */
const menu = document.querySelector<HTMLDetailsElement>('[data-nav-menu]');
if (menu) {
  const toggle = menu.querySelector('summary');
  const close = (refocus: boolean) => {
    if (!menu.open) return;
    menu.open = false;
    if (refocus) toggle?.focus();
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.open) close(true);
  });
  document.addEventListener('click', (e) => {
    if (menu.open && !menu.contains(e.target as Node)) close(false);
  });
  menu.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a')) close(false);
  });
  // never leave it open across a bfcache restore
  window.addEventListener('pageshow', () => close(false));
}

const apple = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
if (!apple) {
  for (const k of document.querySelectorAll<HTMLElement>('[data-kbd-mod]')) k.textContent = 'Ctrl K';
}

export {};

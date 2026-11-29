/**
 * Theme toggle (ops ⇄ dossier). The initial theme is already set before
 * paint by /theme-init.js; this wires up the button(s), keeps the
 * theme-color metas in sync, and follows the OS preference until the user
 * makes an explicit choice. Storage access is always guarded.
 */
type Theme = 'ops' | 'dossier';
const root = document.documentElement;
const META: Record<Theme, string> = { ops: '#0A0B0D', dossier: '#F3F0E8' };
const current = (): Theme => (root.dataset.theme === 'dossier' ? 'dossier' : 'ops');

function readSaved(): Theme | null {
  try {
    const v = localStorage.getItem('theme');
    return v === 'ops' || v === 'dossier' ? v : null;
  } catch {
    return null;
  }
}

function apply(theme: Theme, persist: boolean) {
  root.dataset.theme = theme;
  if (persist) {
    try {
      localStorage.setItem('theme', theme);
    } catch {
      /* storage blocked — the choice lasts for this page only */
    }
  }
  // Both metas (one per media query) follow the active theme.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = META[theme];
  }
  const next = theme === 'ops' ? 'dossier (light)' : 'ops (dark)';
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]')) {
    btn.setAttribute('aria-pressed', String(theme === 'dossier'));
    btn.title = `Switch to ${next} theme`;
  }
}

for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]')) {
  btn.addEventListener('click', () => apply(current() === 'ops' ? 'dossier' : 'ops', true));
}

const light = window.matchMedia('(prefers-color-scheme: light)');
light.addEventListener('change', (e) => {
  if (!readSaved()) apply(e.matches ? 'dossier' : 'ops', false);
});

apply(current(), false);

export {}; // module scope (keeps top-level names private)

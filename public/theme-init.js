/*
 * theme-init.js — runs render-blocking in <head> (tiny, external so the CSP
 * can stay `script-src 'self'` with no inline hashes). Sets data-theme
 * before first paint so there's no flash of the wrong theme.
 * Priority: saved choice → OS preference → "ops".
 * Migrates v1 values: "void" → "ops", "paper" → "dossier".
 * Also sets pre-paint flags CSS uses to avoid layout shift:
 *   html.js        — JS is running (folded mobile filters, sort bar, recon terminal)
 *   html.has-query — the URL carries ?q=, so /search/ reserves room for results
 */
(function () {
  var theme = 'ops';
  try {
    var saved = localStorage.getItem('theme');
    if (saved === 'void') saved = 'ops';
    else if (saved === 'paper') saved = 'dossier';
    if (saved === 'ops' || saved === 'dossier') {
      theme = saved;
      localStorage.setItem('theme', saved);
    } else if (window.matchMedia('(prefers-color-scheme: light)').matches) {
      theme = 'dossier';
    }
  } catch (e) {
    try {
      if (window.matchMedia('(prefers-color-scheme: light)').matches) theme = 'dossier';
    } catch (e2) {
      /* no matchMedia — keep the default */
    }
  }
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.classList.add('js');
  if (/[?&]q=[^&]/.test(location.search)) document.documentElement.classList.add('has-query');
})();

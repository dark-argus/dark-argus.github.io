/**
 * Pagefind search for the ⌘K / "/" dialog and the /search/ page.
 *
 * - The index + WASM load on first use (warmed when the dialog opens).
 * - ↑/↓ move between the input and every result / recent item (real focus,
 *   so screen readers announce links normally); Enter in the input opens the
 *   first result; typing on a result goes back to the input.
 * - Recent searches live in localStorage (wrapped: storage can throw or be
 *   empty in private modes), saved when a result is opened.
 * - Excerpts are rebuilt from Pagefind's HTML as text + <mark> only.
 * - "/" and ⌘K / Ctrl K never fire while you're typing in a field.
 */
type PagefindSub = { title: string; url: string; excerpt: string };
type PagefindResult = {
  url: string;
  excerpt: string;
  meta: { title?: string; kind?: string };
  sub_results?: PagefindSub[];
};
type Pagefind = {
  options: (o: Record<string, unknown>) => Promise<void>;
  debouncedSearch: (
    q: string,
    o?: unknown,
    ms?: number,
  ) => Promise<{ results: { data: () => Promise<PagefindResult> }[] } | null>;
};

const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/');
const RECENT_KEY = 'argus:recent-searches';
const RECENT_MAX = 5;

// One shared promise: every caller waits for import + options() to finish.
let loading: Promise<Pagefind | null> | null = null;
function load(): Promise<Pagefind | null> {
  loading ??= (async () => {
    try {
      // Runtime URL: produced by `pagefind --site dist` after the Astro build.
      const pf = (await import(/* @vite-ignore */ `${BASE}pagefind/pagefind.js`)) as Pagefind;
      await pf.options({ baseUrl: BASE, excerptLength: 24 });
      return pf;
    } catch {
      loading = null; // allow a retry on the next keystroke
      return null;
    }
  })();
  return loading;
}

// ---- recent searches ----
function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string').slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}
function writeRecent(list: string[]) {
  try {
    if (list.length) localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX)));
    else localStorage.removeItem(RECENT_KEY);
  } catch {
    /* storage unavailable: recent searches just won't persist */
  }
}
function remember(q: string) {
  const t = q.trim().slice(0, 80);
  if (t.length < 2) return;
  writeRecent([t, ...readRecent().filter((r) => r.toLowerCase() !== t.toLowerCase())]);
}

// ---- DOM helpers ----
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
}
/** Pagefind excerpt HTML → text nodes + <mark> only (nothing else survives). */
function safeExcerpt(html: string): DocumentFragment {
  const frag = document.createDocumentFragment();
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  for (const node of doc.body.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) frag.append(node.textContent ?? '');
    else if (node.nodeName === 'MARK') frag.append(el('mark', '', node.textContent ?? ''));
    else frag.append(node.textContent ?? '');
  }
  return frag;
}
/** Highlight query words in plain text (titles). */
function highlight(text: string, q: string): DocumentFragment {
  const frag = document.createDocumentFragment();
  const words = q
    .split(/\s+/)
    .filter((w) => w.length > 1)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!words.length) {
    frag.append(text);
    return frag;
  }
  const re = new RegExp(`(${words.join('|')})`, 'gi');
  text.split(re).forEach((part, i) => frag.append(i % 2 ? el('mark', '', part) : part));
  return frag;
}
const recentIcon =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/><path d="M12 8v4l3 2"/></svg>';

function wire(ui: HTMLElement, opts: { syncUrl: boolean; onOpen?: () => void }) {
  const input = ui.querySelector<HTMLInputElement>('[data-search-input]')!;
  const status = ui.querySelector<HTMLElement>('[data-search-status]')!;
  const list = ui.querySelector<HTMLOListElement>('[data-search-results]')!;
  const none = ui.querySelector<HTMLElement>('[data-search-none]')!;
  const noneQ = ui.querySelector<HTMLElement>('[data-search-none-q]')!;
  const recentBox = ui.querySelector<HTMLElement>('[data-search-recent]')!;
  const recentList = ui.querySelector<HTMLUListElement>('[data-search-recent-list]')!;
  const limit = Number(ui.dataset.limit ?? 8);
  const setState = (s: 'idle' | 'loading' | 'results' | 'none' | 'error') => (ui.dataset.state = s);

  const renderRecent = () => {
    const items = readRecent();
    recentBox.hidden = items.length === 0;
    recentList.replaceChildren(
      ...items.map((q) => {
        const li = el('li');
        const b = el('button');
        b.type = 'button';
        b.dataset.recent = q;
        b.innerHTML = recentIcon;
        b.append(el('span', '', q));
        li.append(b);
        return li;
      }),
    );
  };

  let seq = 0;
  const run = async () => {
    const q = input.value.trim();
    const mine = ++seq;
    if (opts.syncUrl) {
      const u = new URL(location.href);
      if (q) u.searchParams.set('q', q);
      else u.searchParams.delete('q');
      history.replaceState(history.state, '', u);
    }
    if (!q) {
      list.replaceChildren();
      none.hidden = true;
      status.textContent = '';
      renderRecent();
      setState('idle');
      return;
    }
    setState('loading');
    if (!loading) status.textContent = 'Loading the index…';
    const pf = await load();
    if (mine !== seq) return;
    if (!pf) {
      list.replaceChildren();
      setState('error');
      status.textContent = 'Search index didn’t load. Browse the writeups or tags instead.';
      return;
    }
    let data: PagefindResult[];
    let total: number;
    try {
      const res = await pf.debouncedSearch(q, {}, 140);
      if (!res || mine !== seq) return; // superseded by a newer keystroke
      total = res.results.length;
      data = await Promise.all(res.results.slice(0, limit).map((r) => r.data()));
    } catch {
      // a fragment fetch failed (offline, or aborted by navigating away): no
      // unhandled rejection, and the UI leaves "loading" if this is still current
      if (mine !== seq) return;
      list.replaceChildren();
      setState('error');
      status.textContent = 'Search hit a network error. Try again, or browse the writeups or tags instead.';
      return;
    }
    if (mine !== seq) return;

    list.replaceChildren(
      ...data.map((d) => {
        const li = el('li', 'sr-item');
        const a = el('a', 'sr');
        a.href = d.url;
        const kind = el('span', 'sr-kind', d.meta.kind ?? 'Post');
        const title = el('span', 'sr-title');
        title.append(highlight(d.meta.title ?? d.url, q));
        const ex = el('span', 'sr-excerpt');
        ex.append(safeExcerpt(d.excerpt));
        a.append(kind, title, ex);
        li.append(a);
        const subs = (d.sub_results ?? []).filter((s) => s.url.includes('#') && s.title && s.title !== d.meta.title).slice(0, 2);
        if (subs.length) {
          const ul = el('ul', 'sr-subs');
          ul.setAttribute('role', 'list');
          for (const s of subs) {
            const sli = el('li');
            const sa = el('a', 'sr-sub');
            sa.href = s.url;
            sa.append(highlight(s.title, q));
            const hidden = el('span', 'visually-hidden', ` (section of ${d.meta.title ?? 'this post'})`);
            sa.append(hidden);
            sli.append(sa);
            ul.append(sli);
          }
          li.append(ul);
        }
        return li;
      }),
    );
    const n = total;
    if (n) {
      none.hidden = true;
      setState('results');
      status.textContent = `${n} result${n === 1 ? '' : 's'} for “${q}”${n > limit ? `, showing ${limit}` : ''}`;
    } else {
      noneQ.textContent = q;
      none.hidden = false;
      setState('none');
      status.textContent = `No results for “${q}”`;
    }
  };

  // ---- events ----
  ui.querySelector('form')!.addEventListener('submit', (e) => {
    e.preventDefault();
    const first = list.querySelector<HTMLAnchorElement>('a');
    if (first) first.click();
    else void run();
  });
  input.addEventListener('input', run);

  const items = () =>
    [...ui.querySelectorAll<HTMLElement>(ui.dataset.state === 'idle' ? '[data-recent], [data-search-suggest]' : '.sr, .sr-sub')].filter(
      (n) => n.offsetParent !== null,
    );
  ui.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    const t = e.target as HTMLElement;
    const all = items();
    const i = all.indexOf(t);
    if (e.key === 'ArrowDown') {
      if (t === input && all[0]) {
        e.preventDefault();
        all[0].focus();
      } else if (i > -1) {
        e.preventDefault();
        (all[i + 1] ?? all[i])!.focus();
      }
    } else if (e.key === 'ArrowUp' && i > -1) {
      e.preventDefault();
      (i === 0 ? input : all[i - 1]!).focus();
    } else if (i > -1 && e.key.length === 1 && e.key !== ' ') {
      input.focus(); // keep typing: the character lands in the input
    } else if (i > -1 && e.key === 'Backspace') {
      e.preventDefault();
      input.focus();
      input.value = input.value.slice(0, -1);
      void run();
    }
  });

  ui.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const recent = t.closest<HTMLElement>('[data-recent]');
    const suggest = t.closest<HTMLElement>('[data-search-suggest]');
    if (recent || suggest) {
      if (suggest && (e.metaKey || e.ctrlKey || e.shiftKey)) return;
      e.preventDefault();
      input.value = (recent?.dataset.recent ?? suggest?.dataset.searchSuggest)!;
      input.focus();
      void run();
      return;
    }
    if (t.closest('[data-search-recent-clear]')) {
      writeRecent([]);
      renderRecent();
      input.focus();
      return;
    }
    if (t.closest('a.sr, a.sr-sub')) {
      remember(input.value);
      opts.onOpen?.();
    }
  });

  renderRecent();
  return { input, run, renderRecent };
}

// ---- inline UI on /search/ (supports ?q=) ----
for (const ui of document.querySelectorAll<HTMLElement>('[data-search-ui]')) {
  if (ui.closest('dialog')) continue;
  const { input, run } = wire(ui, { syncUrl: true });
  const q = new URLSearchParams(location.search).get('q');
  if (q) {
    input.value = q;
    void run();
  }
}

// ---- dialog ----
const dialog = document.querySelector<HTMLDialogElement>('[data-search-dialog]');
if (dialog) {
  const ui = dialog.querySelector<HTMLElement>('[data-search-ui]')!;
  let returnTo: HTMLElement | null = null;
  const { input, renderRecent } = wire(ui, { syncUrl: false, onOpen: () => dialog.close() });

  const open = () => {
    if (dialog.open) {
      input.select();
      return;
    }
    returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    renderRecent();
    dialog.showModal();
    input.focus();
    input.select();
    void load(); // warm the index while the user types
  };
  dialog.addEventListener('close', () => {
    if (returnTo?.isConnected) returnTo.focus({ preventScroll: true });
    returnTo = null;
  });

  document.addEventListener('click', (e) => {
    const trigger = (e.target as HTMLElement).closest('[data-search-open]');
    if (!trigger || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const menu = trigger.closest('details');
    menu?.removeAttribute('open');
    open();
    // opened from a menu that just closed: return focus to its toggle instead
    if (menu) returnTo = menu.querySelector('summary');
  });
  dialog.querySelector('[data-search-close]')?.addEventListener('click', () => dialog.close());
  // Esc in a type=search input only clears it by default: close in one press.
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      dialog.close();
    }
  });
  // a click on the backdrop (the dialog box itself, outside its content) closes
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });

  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.isComposing || e.repeat) return;
    const t = e.target as HTMLElement;
    const typing = t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
    if (typing) return;
    const mod = (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k';
    const slash = e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey;
    if (mod || slash) {
      e.preventDefault();
      open();
    }
  });
}

export {};

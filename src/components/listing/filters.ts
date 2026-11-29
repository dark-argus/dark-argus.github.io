/**
 * Listing enhancement (see Listing.astro / FilterBar.astro).
 * Hiding is done by the generated CSS rules (one source of truth: which radio
 * is checked); this script keeps the URL in sync, announces the result
 * count, refreshes per-option counts, shows the empty state and sorts.
 *
 *   ?platform=htb&category=crypto&difficulty=hard&tag=kerberos&sort=oldest
 */
type State = Record<string, string>;

for (const root of document.querySelectorAll<HTMLElement>('[data-listing]')) {
  const form = root.querySelector<HTMLFormElement>('[data-filters]');
  const list = root.querySelector<HTMLOListElement>('[data-cases]')!;
  const count = root.querySelector<HTMLElement>('[data-count]')!;
  const empty = root.querySelector<HTMLElement>('[data-empty]');
  const sort = root.querySelector<HTMLFieldSetElement>('[data-sort]');
  const cases = [...list.children] as HTMLElement[];
  const facets = form ? [...form.querySelectorAll<HTMLFieldSetElement>('[data-facet]')].map((f) => f.dataset.facet!) : [];
  const one = root.dataset.noun!;
  const many = root.dataset.nouns!;
  const total = cases.length;
  const url = new URL(location.href);
  const toggle = form?.querySelector<HTMLButtonElement>('[data-filters-toggle]');
  const activeN = form?.querySelector<HTMLElement>('[data-active-n]');

  const radio = (name: string, value: string) =>
    form?.querySelector<HTMLInputElement>(`input[name="${name}"][value="${CSS.escape(value)}"]`);
  const state = (): State => {
    const s: State = {};
    for (const f of facets) s[f] = form!.querySelector<HTMLInputElement>(`input[name="${f}"]:checked`)?.value ?? '';
    return s;
  };
  // data-tag is a space-separated list; the other facets hold one value
  const matches = (el: HTMLElement, s: State, skip?: string) =>
    facets.every((f) => f === skip || !s[f] || (el.dataset[f] ?? '').split(' ').includes(s[f]!));

  const sortKey = () => sort?.querySelector<HTMLInputElement>('input:checked')?.value ?? 'newest';
  const applySort = () => {
    const k = sortKey();
    const date = (el: HTMLElement) => el.dataset.date ?? '';
    const lvl = (el: HTMLElement) => Number(el.dataset.level ?? 0);
    const sorted = [...cases].sort((a, b) =>
      k === 'oldest'
        ? date(a).localeCompare(date(b))
        : k === 'hardest'
          ? lvl(b) - lvl(a) || date(b).localeCompare(date(a))
          : date(b).localeCompare(date(a)),
    );
    // only touch the DOM when the order actually changes (keeps focus stable)
    if (sorted.some((el, i) => list.children[i] !== el)) list.append(...sorted);
  };

  const render = (announce: boolean) => {
    const s = state();
    const shown = cases.filter((el) => matches(el, s)).length;
    const active = Object.values(s).some(Boolean);
    const text = active
      ? `<b>${shown}</b> of ${total} ${total === 1 ? one : many}`
      : `<b>${total}</b> ${total === 1 ? one : many}`;
    if (announce || count.innerHTML !== text) count.innerHTML = text;
    if (empty) empty.hidden = shown > 0;
    if (activeN) {
      const n = Object.values(s).filter(Boolean).length;
      activeN.textContent = n ? String(n) : '';
    }

    // per-option counts, given every *other* active facet
    if (form) {
      for (const f of facets) {
        const base = cases.filter((el) => matches(el, s, f));
        for (const label of form.querySelectorAll<HTMLElement>(`[data-facet="${f}"] [data-opt]`)) {
          const v = label.dataset.opt!;
          const n = v ? base.filter((el) => (el.dataset[f] ?? '').split(' ').includes(v)).length : base.length;
          const slot = label.querySelector('[data-n]');
          if (slot) slot.textContent = String(n);
          label.classList.toggle('is-zero', n === 0);
        }
      }
      // a checked option folded into "+N more" must stay visible
      for (const d of form.querySelectorAll<HTMLDetailsElement>('[data-more]')) {
        if (d.querySelector('input:checked')) d.open = true;
      }
    }
  };

  const syncUrl = () => {
    const s = state();
    for (const f of facets) {
      if (s[f]) url.searchParams.set(f, s[f]!);
      else url.searchParams.delete(f);
    }
    const k = sortKey();
    if (k !== 'newest') url.searchParams.set('sort', k);
    else url.searchParams.delete('sort');
    history.replaceState(history.state, '', url);
  };

  // ---- initial state from the URL ----
  for (const f of facets) {
    const v = url.searchParams.get(f);
    const input = v && radio(f, v);
    if (input) input.checked = true;
  }
  if (sort) {
    sort.hidden = false;
    const k = url.searchParams.get('sort');
    const input = k && sort.querySelector<HTMLInputElement>(`input[value="${CSS.escape(k)}"]`);
    if (input) input.checked = true;
    sort.addEventListener('change', () => {
      applySort();
      syncUrl();
    });
  }
  applySort();
  render(false);

  // small screens: "Filters (n)" folds the facets (CSS hides them; see FilterBar)
  toggle?.addEventListener('click', () => {
    const open = form!.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  form?.addEventListener('change', () => {
    render(true);
    syncUrl();
  });
  // reset fires before the inputs are reset
  form?.addEventListener('reset', () =>
    setTimeout(() => {
      render(true);
      syncUrl();
      form.querySelector<HTMLInputElement>('input:checked')?.focus({ preventScroll: true });
    }),
  );
}

export {};

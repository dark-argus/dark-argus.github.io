/**
 * Click-to-zoom for article screenshots, on a native modal <dialog>:
 * top layer, inert background, Esc and focus return come for free.
 *  - opener: the image becomes a real <button> wrapper only once JS runs
 *  - closes on Esc, the Close button, or a click/tap outside the image
 *  - "1:1" toggles fit-to-screen ↔ actual size (scroll/pinch around it)
 */
const imgs = [...document.querySelectorAll<HTMLImageElement>('.prose img')].filter((img) => !img.closest('a, button'));

if (imgs.length && typeof HTMLDialogElement === 'function') {
  const dialog = document.createElement('dialog');
  dialog.className = 'zoom-dialog';
  dialog.setAttribute('aria-label', 'Enlarged image');
  dialog.setAttribute('closedby', 'any');
  dialog.innerHTML =
    '<div class="zoom-bar"><button type="button" class="zoom-btn" data-z="size" aria-pressed="false">1:1</button>' +
    '<button type="button" class="zoom-btn" data-z="close">Close<span aria-hidden="true"> ✕</span></button></div>' +
    '<div class="zoom-stage"><img alt="" decoding="async" /></div><p class="zoom-cap"></p>';
  document.body.append(dialog);
  const big = dialog.querySelector('img')!;
  const cap = dialog.querySelector<HTMLParagraphElement>('.zoom-cap')!;
  const sizeBtn = dialog.querySelector<HTMLButtonElement>('[data-z="size"]')!;
  const closeBtn = dialog.querySelector<HTMLButtonElement>('[data-z="close"]')!;
  let opener: HTMLElement | null = null;

  const setActual = (on: boolean) => {
    dialog.toggleAttribute('data-actual', on);
    sizeBtn.setAttribute('aria-pressed', String(on));
    sizeBtn.textContent = on ? 'Fit' : '1:1';
  };

  const open = (img: HTMLImageElement, trigger: HTMLElement) => {
    opener = trigger;
    big.src = img.currentSrc || img.src;
    big.alt = img.alt;
    cap.textContent = img.alt;
    setActual(false);
    dialog.showModal();
    closeBtn.focus();
  };

  sizeBtn.addEventListener('click', () => setActual(!dialog.hasAttribute('data-actual')));
  closeBtn.addEventListener('click', () => dialog.close());
  big.addEventListener('click', () => setActual(!dialog.hasAttribute('data-actual')));
  // Light dismiss: a click that lands on the dialog itself or the stage/caption
  // padding (not on the image or a control) closes it. Works with or without
  // native `closedby` support.
  dialog.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === dialog || t.classList.contains('zoom-stage') || t.classList.contains('zoom-bar') || t === cap) dialog.close();
  });
  // Keep Tab inside the dialog: cycle 1:1 ↔ Close instead of leaving for the page/body.
  dialog.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    e.preventDefault();
    (document.activeElement === sizeBtn ? closeBtn : sizeBtn).focus();
  });
  dialog.addEventListener('close', () => {
    big.removeAttribute('src');
    opener?.focus();
  });

  for (const img of imgs) {
    // Wrap in a real button: keyboard + AT semantics without role hacks.
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'zoom-trigger';
    btn.setAttribute('aria-label', img.alt ? `Enlarge image: ${img.alt}` : 'Enlarge image');
    img.replaceWith(btn);
    btn.append(img);
    img.classList.add('zoomable');
    btn.addEventListener('click', () => open(img, btn));
  }
}

export {}; // module scope (keeps top-level names private)

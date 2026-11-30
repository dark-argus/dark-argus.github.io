/**
 * Recon-map backdrop engine (components/Backdrop.astro).
 *
 * Draws live contour lines on a fixed <canvas>: a scalar field f(x, y, t)
 * is sampled on a coarse grid, then marching squares turns every iso-level
 * into line segments. Four fields, cycled by the corner control:
 *   terrain  drifting fractal noise (topographic map)
 *   signal   interfering ripples from three wandering emitters
 *   current  domain-warped noise stretched into flow lines
 *   lattice  a wobbling diamond grid
 *
 * On a mouse, an ember lens trails the pointer and re-strokes the nearby
 * contours plus a survey-dot grid with a radial falloff.
 *
 * Budget: ~30 fps, grid cells ≥ 12 CSS px, DPR capped at 2. Rendering
 * stops while paused, in a hidden tab, and under prefers-reduced-motion
 * (one static frame then; the lens stays off). Pattern + pause choice
 * persist in localStorage (guarded: storage can throw).
 */
type Field = (x: number, y: number, t: number) => number;
interface Pattern {
  name: string;
  levels: number[]; // iso-values in 0..1
  heavy?: (k: number) => boolean; // level indexes drawn heavier
  field: Field;
}

const root = document.documentElement;
const box = document.querySelector<HTMLElement>('[data-backdrop]');
const canvas = box?.querySelector<HTMLCanvasElement>('canvas');
const ctx = canvas?.getContext('2d', { alpha: true });
const ctl = document.querySelector<HTMLElement>('[data-bd-ctl]');

/* ---- noise ----------------------------------------------------------- */
const perm = new Uint8Array(512);
{
  const p = Array.from({ length: 256 }, (_, i) => i);
  let s = 7;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [p[i], p[j]] = [p[j]!, p[i]!];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]!;
}
const GX = [1, -1, 1, -1, 1, -1, 0, 0];
const GY = [1, 1, -1, -1, 0, 0, 1, -1];
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
function noise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const X = xi & 255;
  const Y = yi & 255;
  const g = (h: number, dx: number, dy: number) => GX[h & 7]! * dx + GY[h & 7]! * dy;
  const aa = g(perm[perm[X]! + Y]!, xf, yf);
  const ba = g(perm[perm[X + 1]! + Y]!, xf - 1, yf);
  const ab = g(perm[perm[X]! + Y + 1]!, xf, yf - 1);
  const bb = g(perm[perm[X + 1]! + Y + 1]!, xf - 1, yf - 1);
  const u = fade(xf);
  const v = fade(yf);
  return (aa + u * (ba - aa)) * (1 - v) + (ab + u * (bb - ab)) * v;
}
const fbm = (x: number, y: number) => noise(x, y) + 0.5 * noise(x * 2.03, y * 2.03) + 0.25 * noise(x * 4.1, y * 4.1);

/* ---- patterns -------------------------------------------------------- */
const range = (n: number) => Array.from({ length: n }, (_, k) => 0.04 + (0.92 * k) / (n - 1));
const S = 1 / 560;
const PATTERNS: Pattern[] = [
  {
    // drifting fractal terrain: two layers sliding past each other morph the relief
    name: 'Terrain',
    levels: range(20),
    heavy: (k) => k % 5 === 2,
    field: (x, y, t) => {
      const a = noise(x * S + t * 0.018, y * S - t * 0.006) + 0.42 * noise(x * S * 2.1 - t * 0.012 + 7.7, y * S * 2.1 + 3.1);
      const b = 0.09 * noise(x * S * 4.3 + 1.9, y * S * 4.3 - t * 0.02);
      return 0.5 + 0.78 * (a + b);
    },
  },
  {
    // two wandering emitters; their ripples interfere into moiré bands
    name: 'Signal',
    levels: [0.3, 0.5, 0.7],
    heavy: (k) => k === 1,
    field: (x, y, t) => {
      const ax = (0.3 + 0.18 * Math.sin(t * 0.05)) * vw;
      const ay = (0.35 + 0.2 * Math.cos(t * 0.043)) * vh;
      const bx = (0.72 + 0.16 * Math.cos(t * 0.037 + 1)) * vw;
      const by = (0.65 + 0.2 * Math.sin(t * 0.031 + 2)) * vh;
      const d1 = Math.sqrt((x - ax) ** 2 + (y - ay) ** 2);
      const d2 = Math.sqrt((x - bx) ** 2 + (y - by) ** 2);
      return 0.5 + 0.25 * (Math.sin(d1 / 24 - t * 0.8) + Math.sin(d2 / 24 - t * 0.8 + 1.3));
    },
  },
  {
    // evenly spaced streamlines bent by slow noise, like a wind map
    name: 'Current',
    levels: [0.5],
    field: (x, y, t) => {
      const warp = 150 * noise(x / 620 + t * 0.03, y / 620) + 55 * noise(x / 260 - t * 0.025, y / 260 + 4.2);
      return 0.5 + 0.5 * Math.sin((y + warp + t * 6) / 15);
    },
  },
  {
    // a diamond lattice whose cells breathe and shear
    name: 'Lattice',
    levels: [0.5, 0.12, 0.88],
    heavy: (k) => k === 0,
    field: (x, y, t) => {
      const w = 1.3 * noise(x / 520 + t * 0.02, y / 520 - t * 0.015);
      const u = (x + y) / 72 + w;
      const v = (x - y) / 72 - w + t * 0.05;
      return 0.5 + 0.5 * Math.sin(u) * Math.sin(v);
    },
  },
];

/* ---- state ----------------------------------------------------------- */
const KEY = 'argus:backdrop';
let pi = 0;
let paused = false;
try {
  const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { p?: number; paused?: boolean };
  if (typeof saved.p === 'number' && PATTERNS[saved.p]) pi = saved.p;
  paused = saved.paused === true;
} catch {
  /* storage blocked or corrupt — defaults */
}
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ p: pi, paused }));
  } catch {
    /* storage blocked — choice lasts for this page */
  }
};

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover: hover) and (pointer: fine)');

let vw = 0;
let vh = 0;
let dpr = 1;
let cell = 12;
let cols = 0;
let rows = 0;
let grid = new Float32Array(0);
let segN = new Float32Array(0); // x1 y1 x2 y2 … normal levels
let segI = new Float32Array(0); // index levels
let nN = 0;
let nI = 0;
let t = 0;
let last = 0;
let raf = 0;
let mapColor = '';
let lensRgb = '';
let lens = { x: -9999, y: -9999, tx: -9999, ty: -9999, on: false };
const LENS_R = 290;

const animating = () => !paused && !calm.matches;

function readColors() {
  const cs = getComputedStyle(root);
  mapColor = cs.getPropertyValue('--map-line').trim() || 'rgb(236 233 226 / 0.1)';
  lensRgb = cs.getPropertyValue('--lens-rgb').trim() || '255 90 31';
}

function resize() {
  if (!canvas || !ctx) return;
  vw = box!.clientWidth;
  vh = box!.clientHeight;
  // cap the backing store near 4 MP: hairlines stay crisp, big screens stay cheap
  dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4_000_000 / Math.max(1, vw * vh)));
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  cell = Math.max(12, Math.sqrt((vw * vh) / 16000));
  cols = Math.ceil(vw / cell) + 1;
  rows = Math.ceil(vh / cell) + 1;
  grid = new Float32Array(cols * rows);
  const cap = cols * rows * 8;
  segN = new Float32Array(cap);
  segI = new Float32Array(cap);
}

/* sample the field, then marching squares → segment buffers */
function compute() {
  const p = PATTERNS[pi]!;
  const drift = calm.matches ? 0 : scrollY * 0.22;
  for (let j = 0; j < rows; j++) {
    const y = j * cell + drift;
    for (let i = 0; i < cols; i++) grid[j * cols + i] = p.field(i * cell, y, t);
  }
  const lv = p.levels;
  nN = 0;
  nI = 0;
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = grid[j * cols + i]!;
      const b = grid[j * cols + i + 1]!;
      const c = grid[(j + 1) * cols + i + 1]!;
      const d = grid[(j + 1) * cols + i]!;
      const mn = Math.min(a, b, c, d);
      const mx = Math.max(a, b, c, d);
      const x0 = i * cell;
      const y0 = j * cell;
      for (let k = 0; k < lv.length; k++) {
        const L = lv[k]!;
        if (L <= mn || L > mx) continue;
        const heavy = p.heavy ? p.heavy(k) : false;
        // crossing points on the four edges (top, right, bottom, left)
        let n = 0;
        const px = [0, 0, 0, 0];
        const py = [0, 0, 0, 0];
        if (a > L !== b > L) { px[n] = x0 + (cell * (L - a)) / (b - a); py[n++] = y0; }
        if (b > L !== c > L) { px[n] = x0 + cell; py[n++] = y0 + (cell * (L - b)) / (c - b); }
        if (c > L !== d > L) { px[n] = x0 + cell - (cell * (L - c)) / (d - c); py[n++] = y0 + cell; }
        if (d > L !== a > L) { px[n] = x0; py[n++] = y0 + cell - (cell * (L - d)) / (a - d); }
        if (n < 2) continue;
        const buf = heavy ? segI : segN;
        let m = heavy ? nI : nN;
        if (m + 8 > buf.length) continue;
        buf[m++] = px[0]!; buf[m++] = py[0]!; buf[m++] = px[1]!; buf[m++] = py[1]!;
        if (n === 4) { buf[m++] = px[2]!; buf[m++] = py[2]!; buf[m++] = px[3]!; buf[m++] = py[3]!; }
        if (heavy) nI = m; else nN = m;
      }
    }
  }
}

function strokeSegs(buf: Float32Array, n: number, near?: { x: number; y: number }) {
  ctx!.beginPath();
  for (let s = 0; s < n; s += 4) {
    const x1 = buf[s]!;
    const y1 = buf[s + 1]!;
    if (near && Math.abs(x1 - near.x) > LENS_R + cell) continue;
    if (near && Math.abs(y1 - near.y) > LENS_R + cell) continue;
    ctx!.moveTo(x1, y1);
    ctx!.lineTo(buf[s + 2]!, buf[s + 3]!);
  }
  ctx!.stroke();
}

function draw() {
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, vw, vh);
  ctx.lineCap = 'round';
  ctx.strokeStyle = mapColor;
  ctx.lineWidth = 1;
  strokeSegs(segN, nN);
  ctx.lineWidth = 1.9;
  strokeSegs(segI, nI);

  if (lens.on) {
    const g = ctx.createRadialGradient(lens.x, lens.y, 0, lens.x, lens.y, LENS_R);
    g.addColorStop(0, `rgb(${lensRgb} / 0.75)`);
    g.addColorStop(0.45, `rgb(${lensRgb} / 0.35)`);
    g.addColorStop(1, `rgb(${lensRgb} / 0)`);
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.1;
    strokeSegs(segN, nN, lens);
    ctx.lineWidth = 2;
    strokeSegs(segI, nI, lens);
    // survey grid, pinned to the viewport
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    const G = 22;
    for (let y = Math.ceil((lens.y - LENS_R) / G) * G; y < lens.y + LENS_R; y += G) {
      for (let x = Math.ceil((lens.x - LENS_R) / G) * G; x < lens.x + LENS_R; x += G) ctx.rect(x - 0.75, y - 0.75, 1.5, 1.5);
    }
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/* ---- loop ------------------------------------------------------------ */
function frame(now: number) {
  raf = 0;
  const dt = Math.min(0.1, (now - last) / 1000 || 0);
  const moving = animating();
  if (moving && now - last < 32) {
    raf = requestAnimationFrame(frame);
    return;
  }
  last = now;
  if (moving) t += dt;
  if (lens.on) {
    lens.x += (lens.tx - lens.x) * 0.25;
    lens.y += (lens.ty - lens.y) * 0.25;
  }
  if (moving || needCompute) compute();
  needCompute = false;
  draw();
  const lensSettling = lens.on && Math.abs(lens.tx - lens.x) + Math.abs(lens.ty - lens.y) > 0.5;
  if (moving || lensSettling) raf = requestAnimationFrame(frame);
}
let needCompute = true;
const kick = (recompute = false) => {
  if (recompute) needCompute = true;
  if (!raf) raf = requestAnimationFrame(frame);
};

/* ---- controls -------------------------------------------------------- */
function syncControls() {
  if (!ctl) return;
  const p = PATTERNS[pi]!;
  const next = PATTERNS[(pi + 1) % PATTERNS.length]!;
  const name = ctl.querySelector<HTMLElement>('[data-bd-name]');
  if (name) name.textContent = p.name;
  const nextBtn = ctl.querySelector<HTMLButtonElement>('[data-bd-next]');
  if (nextBtn) {
    nextBtn.setAttribute('aria-label', `Background pattern: ${p.name}. Switch to ${next.name}`);
    nextBtn.title = `Switch to ${next.name}`;
  }
  const pauseBtn = ctl.querySelector<HTMLButtonElement>('[data-bd-pause]');
  if (pauseBtn) {
    pauseBtn.hidden = calm.matches;
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseBtn.title = paused ? 'Resume background animation' : 'Pause background animation';
  }
}

/* ---- boot ------------------------------------------------------------ */
if (box && canvas && ctx) {
  readColors();
  resize();
  kick(true);
  requestAnimationFrame(() => box.classList.add('is-live'));

  addEventListener(
    'resize',
    () => {
      resize();
      kick(true);
    },
    { passive: true },
  );
  addEventListener(
    'scroll',
    () => {
      if (!calm.matches) kick(true);
    },
    { passive: true },
  );
  new MutationObserver(() => {
    readColors();
    kick();
  }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    readColors();
    kick();
  });
  calm.addEventListener('change', () => {
    syncControls();
    kick(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      last = performance.now();
      kick();
    }
  });

  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse' || !fine.matches || calm.matches) return;
      lens.tx = e.clientX;
      lens.ty = e.clientY;
      if (!lens.on) {
        lens.on = true;
        lens.x = lens.tx;
        lens.y = lens.ty;
      }
      kick();
    },
    { passive: true },
  );
  const hideLens = () => {
    lens = { ...lens, on: false };
    kick();
  };
  root.addEventListener('pointerleave', hideLens);
  addEventListener('blur', hideLens);

  if (ctl) {
    ctl.hidden = false;
    syncControls();
    ctl.querySelector('[data-bd-next]')?.addEventListener('click', () => {
      pi = (pi + 1) % PATTERNS.length;
      save();
      syncControls();
      kick(true);
    });
    ctl.querySelector('[data-bd-pause]')?.addEventListener('click', () => {
      paused = !paused;
      save();
      syncControls();
      last = performance.now();
      kick(true);
    });
  }
}

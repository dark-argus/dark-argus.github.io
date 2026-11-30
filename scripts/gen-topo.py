"""Generate public/bg/topo.svg — the site's topographic backdrop.

Fractal value noise -> marching squares -> joined, lightly simplified
polylines. Deterministic (fixed seed). Used as a CSS *mask*, so stroke
colour is irrelevant; the theme colours it. Run: python3 scripts/gen-topo.py
"""
import numpy as np
from pathlib import Path

W, H, CELL = 1600, 1000, 10
SEED, LEVELS = 7, 26
rng = np.random.default_rng(SEED)
gx, gy = W // CELL + 1, H // CELL + 1

def value_noise(freq):
    lat = rng.random((freq + 2, int(freq * H / W) + 3))
    xs = np.linspace(0, freq, gx); ys = np.linspace(0, freq * H / W, gy)
    X, Y = np.meshgrid(xs, ys)
    x0, y0 = X.astype(int), Y.astype(int)
    fx, fy = X - x0, Y - y0
    sx, sy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a = lat[x0, y0]; b = lat[x0 + 1, y0]; c = lat[x0, y0 + 1]; d = lat[x0 + 1, y0 + 1]
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy

field = sum(value_noise(f) * amp for f, amp in [(3, 1.0), (6, 0.45), (12, 0.18), (24, 0.06)])
field = (field - field.min()) / (field.max() - field.min())

def interp(p1, p2, v1, v2, t):
    k = (t - v1) / (v2 - v1) if v2 != v1 else 0.5
    return (p1[0] + (p2[0] - p1[0]) * k, p1[1] + (p2[1] - p1[1]) * k)

paths, index = [], []
for li, level in enumerate(np.linspace(0.04, 0.96, LEVELS)):
    segs = []
    for j in range(gy - 1):
        for i in range(gx - 1):
            v = (field[j, i], field[j, i + 1], field[j + 1, i + 1], field[j + 1, i])
            p = ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))
            idx = sum(1 << n for n in range(4) if v[n] > level)
            if idx in (0, 15):
                continue
            edges = []
            for e in range(4):
                a, b = e, (e + 1) % 4
                if (v[a] > level) != (v[b] > level):
                    edges.append(interp(p[a], p[b], v[a], v[b], level))
            if len(edges) == 2:
                segs.append((edges[0], edges[1]))
            elif len(edges) == 4:
                segs += [(edges[0], edges[1]), (edges[2], edges[3])]
    # join segments into polylines via endpoint lookup
    key = lambda q: (round(q[0], 4), round(q[1], 4))
    ends = {}
    for s in segs:
        for q in s:
            ends.setdefault(key(q), []).append(s)
    used = set()
    for s in segs:
        if id(s) in used:
            continue
        used.add(id(s))
        line = [s[0], s[1]]
        for forward in (True, False):
            while True:
                tip = line[-1] if forward else line[0]
                nxt = next((t for t in ends[key(tip)] if id(t) not in used), None)
                if nxt is None:
                    break
                used.add(id(nxt))
                other = nxt[1] if key(nxt[0]) == key(tip) else nxt[0]
                if forward: line.append(other)
                else: line.insert(0, other)
        if len(line) < 6:
            continue
        pts = [(x * CELL, y * CELL) for x, y in line[::2]] + [(line[-1][0] * CELL, line[-1][1] * CELL)]
        # smooth: quadratic curves through segment midpoints, vertices as controls
        # relative commands on an integer grid: short numbers, gzips well
        pts = [(round(x), round(y)) for x, y in pts]
        cx, cy = pts[0]
        d = f'M{cx} {cy}q'
        for a, b in zip(pts[1:-1], pts[2:]):
            mx, my = round((a[0] + b[0]) / 2), round((a[1] + b[1]) / 2)
            d += f'{a[0]-cx} {a[1]-cy} {mx-cx} {my-cy} '
            cx, cy = mx, my
        d = d.rstrip() + f'l{pts[-1][0]-cx} {pts[-1][1]-cy}'
        d = d.replace(' -', '-')
        (index if li % 5 == 2 else paths).append(d)

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice">'
       f'<g fill="none" stroke="#000" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke">'
       f'<path stroke-width="1" d="{"".join(paths)}"/>'
       f'<path stroke-width="2" d="{"".join(index)}"/></g></svg>\n')
out = Path(__file__).resolve().parent.parent / 'public/bg/topo.svg'
out.write_text(svg)
print(out, len(svg), 'bytes', len(paths) + len(index), 'lines')

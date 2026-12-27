// Helpers shared by the server, the browser and the tests. No DOM, no Node APIs.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

/** Small seeded PRNG (mulberry32). Same seed gives the same sequence on every JS engine. */
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + f() * (hi - lo);
  f.int = (lo, hi) => Math.floor(lo + f() * (hi - lo + 1)); // inclusive
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.chance = (p) => f() < p;
  f.gauss = () => (f() + f() + f() + f() - 2) * 1.22; // roughly normal, sd ~0.7
  f.shuffle = (arr) => {
    const o = arr.slice();
    for (let i = o.length - 1; i > 0; i--) {
      const j = Math.floor(f() * (i + 1));
      [o[i], o[j]] = [o[j], o[i]];
    }
    return o;
  };
  return f;
}

export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function cleanName(s) {
  const n = String(s ?? '').normalize('NFKC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim();
  return [...n].slice(0, 12).join('') || 'Mystery';
}

/* Drawings: [{ c: penIndex, w: width, p: [x,y,x,y,...] }] in a 0..100 box. */
export const PENS = ['#1c1410', '#ff4326', '#ffc800', '#12b5a5', '#2946f0', '#ff8ac4', '#ffffff', '#8a5a2b'];

export function cleanStrokes(raw, maxPoints = 1400) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  let left = maxPoints;
  for (const s of raw.slice(0, 160)) {
    if (!s || !Array.isArray(s.p) || left <= 0) continue;
    const p = [];
    for (let i = 0; i + 1 < s.p.length && left > 0; i += 2) {
      const x = Number(s.p[i]), y = Number(s.p[i + 1]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      p.push(clamp(Math.round(x), 0, 100), clamp(Math.round(y), 0, 100));
      left--;
    }
    if (p.length) out.push({ c: clamp(s.c | 0, 0, PENS.length - 1), w: clamp(Number(s.w) || 5, 2, 14), p });
  }
  return out;
}

function loop(cx, cy, rx, ry, from = 0, to = 1, n = 14) {
  const p = [];
  for (let i = 0; i <= n; i++) {
    const a = (from + ((to - from) * i) / n) * Math.PI * 2;
    p.push(clamp(Math.round(cx + Math.cos(a) * rx), 0, 100), clamp(Math.round(cy + Math.sin(a) * ry), 0, 100));
  }
  return p;
}

/** A doodled face, for bots and for anyone who would rather roll the dice than draw. */
export function randomFace(r = Math.random) {
  if (!r.pick) r = rng((Math.random() * 2 ** 32) >>> 0);
  const s = [], ey = r.int(34, 44), gap = r.int(17, 25), w = r.int(4, 6);
  const eye = r.int(0, 5);
  for (const side of [-1, 1]) {
    const x = 50 + side * gap;
    if (eye === 0) s.push({ c: 0, w: 12, p: [x, ey, x, ey + 1] });
    if (eye === 1) { s.push({ c: 6, w: 14, p: loop(x, ey, 5, 5) }, { c: 0, w, p: loop(x, ey, 11, 12) }, { c: 0, w: 8, p: [x + 2, ey + 2, x + 2, ey + 3] }); }
    if (eye === 2) s.push({ c: 0, w, p: [x - 8, ey - 8, x + 8, ey + 8] }, { c: 0, w, p: [x + 8, ey - 8, x - 8, ey + 8] });
    if (eye === 3) s.push({ c: 0, w, p: loop(x, ey + 4, 10, 10, 0.5, 1) });
    if (eye === 4) s.push({ c: 4, w: 7, p: loop(x, ey, 7, 7) }, { c: 0, w, p: [x - 11, ey - 14 + side * 4, x + 11, ey - 14 - side * 4] });
    if (eye === 5) s.push({ c: 0, w: side < 0 ? 12 : w, p: side < 0 ? [x, ey, x, ey + 1] : loop(x, ey, 13, 13) });
  }
  const m = r.int(0, 5), my = r.int(68, 76);
  if (m === 0) s.push({ c: 0, w, p: loop(50, my - 8, 24, 16, 0.03, 0.47) });
  if (m === 1) s.push({ c: 1, w: 12, p: loop(50, my, 8, 7) }, { c: 0, w, p: loop(50, my, 15, 13) });
  if (m === 2) s.push({ c: 0, w, p: [28, my, 36, my - 6, 44, my, 52, my - 6, 60, my, 70, my - 6] });
  if (m === 3) s.push({ c: 6, w: 12, p: [32, my, 68, my] }, { c: 0, w: 4, p: [26, my - 8, 74, my - 8, 74, my + 8, 26, my + 8, 26, my - 8] }, { c: 0, w: 3, p: [42, my - 8, 42, my + 8] }, { c: 0, w: 3, p: [58, my - 8, 58, my + 8] });
  if (m === 4) s.push({ c: 0, w, p: [32, my, 60, my, 70, my - 8] });
  if (m === 5) s.push({ c: 0, w, p: loop(50, my - 4, 20, 8, 0, 0.5) }, { c: 5, w: 11, p: [54, my + 4, 55, my + 12] });
  if (r.chance(0.4)) s.push({ c: 5, w: 10, p: [20, 60, 22, 60] }, { c: 5, w: 10, p: [78, 60, 80, 60] });
  if (r.chance(0.25)) s.push({ c: 7, w: 7, p: [32, 60, 42, 56, 50, 60, 58, 56, 68, 60] });
  return s;
}

/** What a robot vandal scribbles on you. */
export function randomGraffiti(r) {
  const s = [];
  const k = r.int(0, 2);
  if (k !== 1) s.push({ c: 0, w: 8, p: [22, 54, 32, 62, 42, 60, 50, 56, 58, 60, 68, 62, 78, 54] });
  if (k !== 0) s.push({ c: 1, w: 5, p: loop(30, 38, 15, 14) }, { c: 1, w: 5, p: loop(70, 38, 15, 14) }, { c: 1, w: 5, p: [45, 38, 55, 38] });
  s.push({ c: 3, w: 5, p: [8, 12, 14, 4, 20, 14, 28, 4, 34, 14] });
  return s;
}

/** A robot's idea of still-life art. */
export function botDoodle(r) {
  const s = [], c = r.int(1, 5), n = r.int(3, 6);
  s.push({ c: 0, w: 5, p: r.chance(0.5) ? loop(50, 52, r.int(18, 36), r.int(16, 34)) : [24, 26, 76, 24, 78, 76, 22, 78, 24, 26] });
  for (let i = 0; i < n; i++) {
    const x = r.int(20, 80), y = r.int(20, 80);
    s.push({ c: r.chance(0.5) ? c : 0, w: r.int(4, 9), p: r.chance(0.5) ? loop(x, y, r.int(4, 14), r.int(4, 14)) : [x, y, r.int(15, 85), r.int(15, 85)] });
  }
  return s;
}

/** Rank [{id, v}] high to low; equal values share a rank. */
export function rank(rows) {
  const o = rows.slice().sort((a, b) => b.v - a.v);
  let place = 0;
  o.forEach((x, i) => { if (i && x.v < o[i - 1].v) place = i; x.place = place; });
  return o;
}

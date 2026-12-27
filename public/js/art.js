// Every picture in the game is drawn here, in code. Nothing to load, crisp at any size.
import { PENS } from '/shared/util.js';
export const INK = '#1c1410', CREAM = '#fff4dc';
export const C = { tomato: '#ff4326', yellow: '#ffc800', teal: '#0fb5a6', cobalt: '#2946f0', pink: '#ff7ab8', sky: '#4cc3ff', orange: '#ff8a1f', cream: '#ffe9b8', mint: '#5fdc9a', steel: '#b9c3cc', dark: '#4a4440', brown: '#a5642e' };
const FONT = 'Bungee, "Arial Black", sans-serif';

/* ---- pencil box ---- */
export function pen(g, lw = 5) {
  const go = (fill, w = lw) => { if (fill) { g.fillStyle = fill; g.fill(); } if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = g.lineCap = 'round'; g.stroke(); } };
  return {
    R: (x, y, w, h, r, f, s) => { g.beginPath(); g.roundRect(x, y, w, h, r); go(f, s); },
    O: (x, y, r, f, s, ry) => { g.beginPath(); g.ellipse(x, y, r, ry ?? r, 0, 0, Math.PI * 2); go(f, s); },
    P: (p, f, s) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); go(f, s); },
    L: (p, c = INK, w = lw) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.lineWidth = w; g.strokeStyle = c; g.lineJoin = g.lineCap = 'round'; g.stroke(); },
    A: (x, y, r, a, b, c = INK, w = lw) => { g.beginPath(); g.arc(x, y, r, a, b); g.lineWidth = w; g.strokeStyle = c; g.lineCap = 'round'; g.stroke(); },
    S: (d, f, s) => { const p = new Path2D(d); if (f) { g.fillStyle = f; g.fill(p); } const w = s ?? lw; if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } },
  };
}
/** Signwriter text. Shrinks to fit `max`. Returns the drawn width. */
export function text(g, str, x, y, size, o = {}) {
  str = String(str);
  g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot);
  const face = o.body ? 'Lexend, system-ui, sans-serif' : FONT, wt = o.body ? (o.weight || 700) + ' ' : '';
  g.font = `${wt}${size}px ${face}`;
  let w = g.measureText(str).width;
  if (o.max && w > o.max) { size *= o.max / w; g.font = `${wt}${size}px ${face}`; w = o.max; }
  g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
  const dy = size * (o.body ? 0.02 : 0.04);
  if (o.drop) { g.fillStyle = o.dropc || INK; g.lineWidth = (o.stroke || 0); g.strokeStyle = o.dropc || INK; g.lineJoin = 'round'; for (let i = o.drop; i > 0; i -= 2) { if (o.stroke) g.strokeText(str, i * 0.35, dy + i); g.fillText(str, i * 0.35, dy + i); } }
  if (o.stroke) { g.lineWidth = o.stroke; g.strokeStyle = o.strokec || INK; g.lineJoin = 'round'; g.strokeText(str, 0, dy); }
  g.fillStyle = o.fill || INK; g.fillText(str, 0, dy);
  g.restore(); return w;
}

/* ---- the junk, each in a 100 x 100 box centred on 0,0 ---- */
const ART = {
  rollingpin(g, { R, L }) { g.rotate(-0.7); R(-52, -7, 104, 14, 7, C.tomato); R(-34, -16, 68, 32, 9, '#e6b271'); L([-20, -6, 14, -6], '#f7d6a4', 5); },
  vinyl(g, { O, A }) { O(0, 0, 45, '#2a2523'); A(0, 0, 35, 3.6, 5.2, '#6b625d', 4); A(0, 0, 27, 0.4, 1.9, '#6b625d', 4); O(0, 0, 15, C.tomato); O(0, 0, 3, CREAM, 3); },
  brolly(g, { S, L }) { L([0, -40, 0, 34], INK, 7); g.beginPath(); S('M0 34 Q0 46 -10 46 Q-19 46 -19 36', null, 7); S('M-46 2 Q-42 -42 0 -42 Q42 -42 46 2 Q34 -8 23 2 Q12 -8 0 2 Q-12 -8 -23 2 Q-34 -8 -46 2Z', C.cobalt); S('M-23 2 Q-18 -32 0 -42 Q18 -32 23 2 Q12 -8 0 2 Q-12 -8 -23 2Z', C.sky); },
  plunger(g, { R, S }) { R(-6, -48, 12, 62, 5, '#e6b271'); S('M-32 40 Q-32 8 0 8 Q32 8 32 40Z', C.tomato); R(-36, 34, 72, 13, 6, '#c92d14'); },
  toaster(g, { R, L, O }) { R(-24, -46, 20, 34, 5, '#e2a050'); R(5, -40, 20, 30, 5, '#e2a050'); R(-44, -20, 82, 58, 16, C.steel); L([-30, -4, -30, 20], '#eef3f6', 6); R(36, -8, 13, 12, 3, INK); O(-12, 22, 5, C.tomato, 3); R(-36, 37, 14, 8, 2, INK); R(16, 37, 14, 8, 2, INK); },
  boombox(g, { R, O, L }) { R(-28, -40, 56, 26, 8, null, 7); R(-48, -24, 96, 62, 8, C.pink); O(-26, 10, 16, INK); O(-26, 10, 7, C.steel, 3); O(26, 10, 16, INK); O(26, 10, 7, C.steel, 3); R(-10, -2, 20, 15, 3, C.yellow, 4); for (let i = 0; i < 4; i++) L([-14 + i * 9, -14, -13 + i * 9, -14], INK, 5); },
  washer(g, { R, O, S }) { R(-38, -44, 76, 88, 8, '#f3f6f7'); R(-38, -44, 76, 20, 8, C.steel); O(22, -34, 5, C.tomato, 3); R(-30, -38, 26, 8, 2, INK, 0); O(0, 10, 25, C.steel); O(0, 10, 18, C.sky); S('M-17 12 Q-8 4 0 12 Q8 20 17 12 Q14 28 0 28 Q-14 28 -17 12Z', '#dff5ff', 3); },
  telly(g, { R, L, O }) { L([-4, -30, -22, -48], INK, 5); L([4, -30, 20, -48], INK, 5); L([-24, 36, -30, 47], INK, 7); L([24, 36, 30, 47], INK, 7); R(-46, -32, 92, 68, 10, C.brown); R(-38, -24, 58, 52, 13, '#bfe9d9'); L([-28, -8, -16, -16], '#fff', 6); O(33, -12, 6, C.yellow, 4); O(33, 6, 6, CREAM, 4); L([28, 22, 38, 22], INK, 4); },
  skates(g, { S, R, O }) { S('M-30 -40 L4 -40 L6 -14 Q38 -12 40 14 L-30 14Z', C.sky); R(-34, 12, 80, 10, 4, C.tomato); O(-18, 32, 12, C.yellow); O(26, 32, 12, C.yellow); O(-18, 32, 3, INK, 0); O(26, 32, 3, INK, 0); R(-30, -46, 36, 12, 4, CREAM); },
  pogo(g, { L, R }) { L([0, -36, 0, 4], INK, 13); L([0, -36, 0, 4], C.steel, 5); L([-26, -38, 26, -38], INK, 13); L([-26, -38, 26, -38], C.tomato, 5); L([-22, 4, 22, 4], INK, 12); L([-13, 12, 13, 17, -13, 23, 13, 29, -13, 35], INK, 6); R(-9, 38, 18, 9, 4, C.tomato); },
  mower(g, { L, R, O }) { L([-46, -42, -32, -42, -10, 6], INK, 8); R(-22, -4, 62, 28, 8, C.mint); R(-6, -20, 28, 18, 5, C.tomato); O(-14, 28, 14, INK); O(-14, 28, 5, C.yellow, 0); O(34, 30, 11, INK); O(34, 30, 4, C.yellow, 0); },
  chair(g, { R, L, O }) { R(-24, -48, 48, 42, 12, C.cobalt); L([0, -6, 0, 30], INK, 8); R(-32, -2, 64, 17, 8, C.cobalt); L([-28, 38, 0, 28, 28, 38], INK, 7); O(-28, 42, 6, C.steel, 4); O(0, 42, 6, C.steel, 4); O(28, 42, 6, C.steel, 4); },
  kettle(g, { S, O, A }) { A(0, -16, 26, Math.PI, 0, INK, 9); S('M26 6 L46 -14 L50 -8 L34 28Z', C.steel); S('M-36 38 Q-40 -16 0 -16 Q40 -16 36 38Z', C.teal); O(0, -20, 6, C.yellow); S('M-22 24 Q-22 2 -8 -2', null, 5); },
  lavalamp(g, { P, O }) { P([-20, 24, 20, 24, 28, 46, -28, 46], C.steel); P([-20, 24, -11, -32, 11, -32, 20, 24], C.pink); P([-11, -32, 11, -32, 6, -47, -6, -47], C.steel); O(-3, 10, 9, C.yellow, 0, 11); O(4, -10, 6, C.yellow, 0, 8); O(-2, -24, 3.5, C.yellow, 0); },
  blender(g, { P, R, O, L }) { R(-22, -47, 44, 10, 4, INK); P([-28, -38, 28, -38, 20, 14, -20, 14], '#d8f6ff'); P([-25, -14, 25, -14, 20, 14, -20, 14], C.mint, 3); L([-7, 4, 7, 9], INK, 4); L([7, 4, -7, 9], INK, 4); P([-22, 14, 22, 14, 30, 46, -30, 46], C.tomato); O(0, 31, 7, CREAM, 4); },
  rocket(g, { L, R, P }) { g.rotate(0.35); L([12, 4, 12, 50], INK, 6); P([-17, -20, 17, -20, 0, -49], C.yellow); R(-14, -20, 28, 46, 3, C.tomato); L([-12, -4, 12, -14], CREAM, 6); L([-12, 14, 12, 4], CREAM, 6); R(-14, -20, 28, 46, 3, null); },
  cone(g, { P, R }) { P([-9, -46, 9, -46, 30, 34, -30, 34], C.orange); P([-14, -24, 14, -24, 19, -6, -19, -6], CREAM, 0); P([-24, 11, 24, 11, 28, 26, -28, 26], CREAM, 0); P([-9, -46, 9, -46, 30, 34, -30, 34]); R(-44, 32, 88, 13, 4, C.orange); },
  gnome(g, { S, O, R, L }) { R(-22, 12, 44, 30, 8, C.cobalt); L([-20, 28, 20, 28], INK, 6); O(0, -6, 19, '#ffc9a3'); S('M-21 -12 Q-14 -34 6 -49 Q18 -34 21 -12Z', C.tomato); S('M-20 0 Q0 14 20 0 Q20 30 0 38 Q-20 30 -20 0Z', '#fff'); O(0, 0, 6, '#ff9d7a', 4); O(-8, -7, 2.5, INK, 0); O(8, -7, 2.5, INK, 0); R(-20, 40, 17, 9, 4, INK); R(3, 40, 17, 9, 4, INK); },
  disco(g, { L, O }) {
    L([0, -50, 0, -34], INK, 5); O(0, 4, 38, C.steel); g.save(); g.beginPath(); g.arc(0, 4, 36, 0, 7); g.clip();
    const q = ['#eaf6ff', C.pink, C.sky, '#94a2ae', C.yellow];
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) if ((x * 7 + y * 5) % 3) { g.fillStyle = q[(x * 3 + y * 2) % 5]; g.fillRect(-36 + x * 12.5, -32 + y * 12.5, 9.5, 9.5); }
    g.restore(); O(0, 4, 38, null);
  },
  duck(g, { S, O }) { S('M-40 8 Q-46 -8 -36 -12 Q-24 2 -4 -2 Q-14 -14 -8 -28 Q2 -46 20 -38 Q36 -30 30 -10 Q44 4 38 22 Q30 42 0 42 Q-34 42 -40 8Z', C.yellow); S('M31 -26 L49 -20 L31 -12Z', C.orange); O(18, -25, 4, INK, 0); S('M-18 14 Q-6 30 12 18', null, 5); },
};
export function item(g, id, x, y, size, rot = 0) {
  if (!ART[id]) return;
  g.save(); g.translate(x, y); g.scale(size / 100, size / 100); if (rot) g.rotate(rot); ART[id](g, pen(g)); g.restore();
}
const itemCache = new Map();
/** Pre-rendered version, for piles of the stuff. */
export function sprite(id, px = 128) {
  const k = id + px; let c = itemCache.get(k);
  if (!c) { c = canvas(px, px); item(c.getContext('2d'), id, px / 2, px / 2, px * 0.88); itemCache.set(k, c); }
  return c;
}
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/* ---- faces ---- */
export function strokes(g, list, x, y, size) {
  g.save(); g.translate(x, y); g.scale(size / 100, size / 100); g.lineCap = g.lineJoin = 'round';
  for (const s of list) {
    g.strokeStyle = PENS[s.c]; g.lineWidth = s.w; g.beginPath();
    g.moveTo(s.p[0], s.p[1]); if (s.p.length === 2) g.lineTo(s.p[0] + 0.1, s.p[1]);
    for (let i = 2; i < s.p.length; i += 2) g.lineTo(s.p[i], s.p[i + 1]);
    g.stroke();
  }
  g.restore();
}
const lighten = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
export { lighten };
/** A bot's head is an old telly showing the face its owner drew. Cached until the face changes. */
export function headSprite(p) {
  const f = p.faceRef, key = f?.v ?? 0;
  if (p._head && p._headKey === key + p.color) return p._head;
  const c = canvas(300, 270), g = c.getContext('2d'); g.scale(2.5, 2.5); g.translate(60, 56);
  const { R, O, L } = pen(g, 5);
  R(-54, -10, 12, 22, 4, C.steel); R(42, -10, 12, 22, 4, C.steel);
  R(-46, -46, 92, 92, 20, p.color); g.beginPath(); g.roundRect(-40, -41, 80, 9, 5); g.fillStyle = 'rgba(255,255,255,.4)'; g.fill();
  R(-37, -35, 74, 72, 15, '#fff6e2', 4);
  g.save(); g.beginPath(); g.roundRect(-35, -33, 70, 68, 13); g.clip();
  if (f) { strokes(g, f.face, -36, -35, 72); if (f.graf?.length) strokes(g, f.graf, -36, -35, 72); }
  g.restore();
  p._head = c; p._headKey = key + p.color; return c;
}
export function head(g, p, x, y, size, rot = 0, sx = 1, sy = 1) {
  const c = headSprite(p); g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale((size / 100) * sx, (size / 100) * sy); g.drawImage(c, -60, -56, 120, 108); g.restore();
}

/* ---- whole bots. (x, y) is the point between the feet ---- */
export function bot(g, p, x, y, s, o = {}) {
  const parts = o.parts || p.parts || {}, t = o.t || 0, k = s / 200, { R, O, L } = pen(g, 5);
  const bob = Math.sin(t * 5 + (o.seed || 0)) * 3;
  g.save(); g.translate(x, y); g.scale(k * (o.flip ? -1 : 1), k);
  const put = (slot, px, py, sz, rot = 0) => { const e = parts[slot]; if (!e) return; if (e[1] === 3) glow(g, px, py, sz * 0.62, t); item(g, e[0], px, py, sz, rot); };
  put('engine', -52, -96 + bob * 0.6, 78, -0.25);
  if (parts.legs) put('legs', 0, -30, 80); else { L([-18, -46, -20, -8], INK, 12); L([18, -46, 20, -8], INK, 12); R(-36, -14, 28, 14, 6, C.dark); R(8, -14, 28, 14, 6, C.dark); }
  L([-36, -90 + bob, -58, -68 + bob], INK, 11); O(-60, -65 + bob, 8, C.steel, 4);
  R(-38, -112 + bob, 76, 58, 13, lighten(p.color, -0.18)); O(-24, -100 + bob, 3, INK, 0); O(24, -100 + bob, 3, INK, 0);
  if (parts.armour) put('armour', 0, -82 + bob, 66); else { R(-16, -94 + bob, 32, 22, 4, CREAM, 4); L([-8, -83 + bob, 0, -83 + bob, 4, -88 + bob, 8, -80 + bob], C.tomato, 3); }
  const sw = o.swing || Math.sin(t * 5 + 1) * 0.12;
  g.save(); g.translate(38, -90 + bob); g.rotate(sw); L([0, 0, 24, 4], INK, 11); put('weapon', 42, -10, 76, 0.2); O(26, 5, 8, C.steel, 4); g.restore();
  L([0, -124 + bob, 0, -110 + bob], INK, 14);
  head(g, p, 0, -158 + bob * 1.4, 94, Math.sin(t * 2.5 + (o.seed || 0)) * 0.05);
  put('hat', 0, -222 + bob * 1.4, 62, Math.sin(t * 3) * 0.05);
  g.restore();
}
function glow(g, x, y, r, t) {
  g.save(); g.translate(x, y); g.rotate(t * 0.8); g.fillStyle = 'rgba(255,214,40,.75)';
  g.beginPath(); for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, q = i % 2 ? r * 0.72 : r * 1.12; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); g.restore();
}

/* ---- KK the raccoon, who runs the yard ---- */
export function raccoon(g, x, y, s, t = 0, talk = false) {
  const k = s / 200, { S, O, R, L } = pen(g, 5);
  const blink = t % 3.7 < 0.13, b = Math.sin(t * 3) * 2;
  g.save(); g.translate(x, y); g.scale(k, k);
  // tail
  g.save(); g.translate(48, 62); g.rotate(0.5 + Math.sin(t * 2.2) * 0.16);
  for (let i = 0; i < 5; i++) { O(22 + i * 17, -i * 9, 19 - Math.abs(i - 2) * 1.5, i % 2 ? INK : '#8c949c'); }
  g.restore();
  // boiler suit
  S('M-52 100 Q-58 34 0 32 Q58 34 52 100Z', C.orange); S('M-20 36 L0 60 L20 36', CREAM); R(-34, 68, 24, 18, 4, CREAM, 4);
  L([-29, 77, -15, 77], INK, 4); O(18, 74, 4, C.yellow, 3); O(18, 90, 4, C.yellow, 3);
  g.translate(0, b);
  // ears, head, mask
  S('M-56 -34 Q-66 -74 -44 -76 Q-26 -74 -20 -54Z', '#8c949c'); S('M56 -34 Q66 -74 44 -76 Q26 -74 20 -54Z', '#8c949c');
  S('M-49 -44 Q-54 -64 -43 -65 Q-34 -62 -30 -54Z', C.pink, 0); S('M49 -44 Q54 -64 43 -65 Q34 -62 30 -54Z', C.pink, 0);
  S('M0 -62 Q58 -62 64 -10 Q74 10 52 24 Q30 44 0 44 Q-30 44 -52 24 Q-74 10 -64 -10 Q-58 -62 0 -62Z', '#a7afb7');
  S('M-60 -2 Q-44 -28 -14 -14 Q0 -8 14 -14 Q44 -28 60 -2 Q56 22 32 16 Q14 10 0 12 Q-14 10 -32 16 Q-56 22 -60 -2Z', INK, 0);
  O(0, 22, 25, CREAM, 0, 18);
  if (blink) { L([-38, 0, -22, 0], CREAM, 5); L([22, 0, 38, 0], CREAM, 5); } else { O(-29, -1, 11, '#fff', 0); O(29, -1, 11, '#fff', 0); O(-27, 0, 5.5, INK, 0); O(27, 0, 5.5, INK, 0); O(-25, -2, 2, '#fff', 0); O(29, -2, 2, '#fff', 0); }
  O(0, 12, 8, INK, 0, 6);
  if (talk && Math.sin(t * 22) > -0.2) { O(0, 29, 10, C.tomato, 4, 6 + Math.sin(t * 22) * 3); } else S('M-12 26 Q0 35 12 26', null, 4);
  // hard hat
  S('M-44 -46 Q-42 -88 0 -90 Q42 -88 44 -46Z', C.yellow); R(-54, -52, 108, 11, 5, C.yellow); R(-9, -92, 18, 42, 5, C.yellow, 4);
  text(g, 'KK', 25, -65, 17);
  g.restore();
}

/* ---- backgrounds ---- */
export function sunburst(g, W, H, color, t, cx = W / 2, cy = H * 0.52) {
  g.fillStyle = color; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.13)'; const R = Math.hypot(W, H);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + t * 0.05; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(cx + Math.cos(a + 0.262) * R, cy + Math.sin(a + 0.262) * R); g.fill(); }
}
/** Silhouette of the yard along the bottom of the screen. */
export function yard(g, W, H, t, h = 130, fill = 'rgba(28,20,16,.9)') {
  g.fillStyle = fill; g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= W + 40; x += 40) { const i = x / 40, y = Math.sin(i * 0.7) * 0.35 + Math.sin(i * 1.9 + 1) * 0.2 + ((i * 7919) % 13) / 40; g.lineTo(x, H - h * (0.55 + y * 0.5)); g.lineTo(x + 24, H - h * (0.5 + y * 0.5)); }
  g.lineTo(W, H); g.fill();
}
export function hazard(g, x, y, w, h, t = 0) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = C.yellow; g.fillRect(x, y, w, h); g.fillStyle = INK;
  const s = h * 1.1, off = (t * 30) % (s * 2);
  for (let i = x - s * 3 + off; i < x + w + s; i += s * 2) { g.beginPath(); g.moveTo(i, y + h); g.lineTo(i + s, y + h); g.lineTo(i + s + h, y); g.lineTo(i + h, y); g.fill(); }
  g.restore();
}
export function bolt(g, x, y, r, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.cos((i / 6) * Math.PI * 2) * r, Math.sin((i / 6) * Math.PI * 2) * r); g.closePath();
  g.fillStyle = C.yellow; g.fill(); g.lineWidth = r * 0.22; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke();
  g.beginPath(); g.arc(0, 0, r * 0.4, 0, 7); g.fillStyle = INK; g.fill(); g.restore();
}
export function bubble(g, str, x, y, max, size = 26, tail = -1) {
  g.save(); g.font = `600 ${size}px Lexend, sans-serif`;
  const words = str.split(' '), lines = ['']; let w = 0;
  for (const q of words) { const n = (lines.at(-1) + ' ' + q).trim(); if (g.measureText(n).width > max && lines.at(-1)) lines.push(q); else lines[lines.length - 1] = n; }
  for (const l of lines) w = Math.max(w, g.measureText(l).width);
  const h = lines.length * size * 1.25 + 30, bw = w + 44, { S } = pen(g, 5);
  const bx = tail < 0 ? x : x - bw;
  S(`M${bx + 18} ${y - h / 2} H${bx + bw - 18} Q${bx + bw} ${y - h / 2} ${bx + bw} ${y - h / 2 + 18} ${tail > 0 ? `V${y - 8} L${bx + bw + 24} ${y + 14} L${bx + bw} ${y + 16}` : ''} V${y + h / 2 - 18} Q${bx + bw} ${y + h / 2} ${bx + bw - 18} ${y + h / 2} H${bx + 18} Q${bx} ${y + h / 2} ${bx} ${y + h / 2 - 18} ${tail < 0 ? `V${y + 16} L${bx - 24} ${y + 14} L${bx} ${y - 8}` : ''} V${y - h / 2 + 18} Q${bx} ${y - h / 2} ${bx + 18} ${y - h / 2}Z`, CREAM);
  g.fillStyle = INK; g.textBaseline = 'middle'; g.textAlign = 'left'; lines.forEach((l, i) => g.fillText(l, bx + 22, y - h / 2 + 15 + size * 1.25 * (i + 0.5)));
  g.restore(); return bw;
}

// MAGNET RUSH: hold to swing round the nearest magnet, let go to fly, stay ahead of the crusher.
// Only + - * / and sqrt are used, so a run replays identically on every device and on the server.
import { rng, hash } from './util.js';
export const W = 420, DT = 1 / 60, MAX_TICKS = 36000, RANGE = 255;
const DAY = 86400000;
export const today = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 10);
export const dayNumber = (day) => Math.floor(Date.parse(day) / DAY) - 20600;
export const seedFor = (day) => hash('kkscrap-rush-' + day);

export function createRush(seed) {
  const r = rng(seed), nodes = [], bolts = [], saws = [], cells = [];
  let genY = 190, px = W / 2;
  const s = { tick: 0, x: W / 2, y: 40, vx: 0, vy: 0, node: null, rope: 0, spin: 1, held: false, floor: 20, crush: 20, go: false, dead: false, top: 40, bolts: 0, points: 0, combo: 0, best: 0, last: -1, airAt: 0, stun: 0, score: 0, nodes, boltsList: bolts, saws, cells, ev: [] };
  const gen = (upto) => {
    while (genY < upto) {
      const i = nodes.length, hard = Math.min(1, i / 60); let x = r.range(64, W - 64);
      if (Math.abs(x - px) < 70) x = px > W / 2 ? px - r.range(90, 190) : px + r.range(90, 190);
      const n = { i, x, y: genY, x0: x, move: i > 22 && r.chance(0.18 + hard * 0.25) ? r.range(24, 58) : 0, ph: r.int(0, 239) }; if (i === 0) n.x = n.x0 = W / 2 + 70; nodes.push(n);
      const gap = 128 + hard * 62 + r.range(0, 34), k = r.int(2, 5), dir = r.chance(0.5) ? 1 : -1;
      for (let j = 0; j < k; j++) { const f = (j + 1) / (k + 1), bend = f * (1 - f) * 4; bolts.push({ x: Math.max(24, Math.min(W - 24, n.x + dir * (38 + bend * 74))), y: genY + f * gap, got: false }); }
      if (i > 9 && r.chance(0.16 + hard * 0.3)) saws.push({ x: r.chance(0.5) ? r.range(20, 70) : r.range(W - 70, W - 20), y: genY + gap * 0.5, r: 20 });
      if (i > 4 && i % 9 === 5) cells.push({ x: r.range(60, W - 60), y: genY + gap * 0.6, got: false });
      px = x; genY += gap;
    }
  };
  const say = (e, d) => s.ev.push({ e, ...d });
  const tri = (t) => { const k = (t % 240) / 240; return k < 0.5 ? k * 4 - 1 : 3 - k * 4; };
  gen(1400);

  s.step = (hold) => {
    if (s.dead) return; s.tick++; gen(s.y + 1400);
    for (let i = Math.max(0, nodes.length - 26); i < nodes.length; i++) { const n = nodes[i]; if (n.move) n.x = Math.max(40, Math.min(W - 40, n.x0 + tri(s.tick + n.ph) * n.move)); }
    if (hold && !s.go) { s.go = true; s.crush = -230; say('go'); } if (s.stun > 0) s.stun--;
    // grab
    if (hold && !s.node && !s.stun) {
      let b = null, bc = 1e9; for (let i = nodes.length - 1; i >= 0; i--) { const n = nodes[i]; if (n.y < s.y - RANGE) break; const dx = n.x - s.x, dy = n.y - s.y, d = Math.sqrt(dx * dx + dy * dy); if (d > RANGE) continue; const c = d - dy * 0.55; if (c < bc) { bc = c; b = n; } }
      if (b) {
        const dx = s.x - b.x, dy = s.y - b.y, d = Math.max(30, Math.sqrt(dx * dx + dy * dy)); s.node = b; s.rope = d; const cr = (dx * s.vy - dy * s.vx) / d; s.spin = cr > 0 ? 1 : cr < 0 ? -1 : dx > 0 ? 1 : -1;
        if (b.i > s.last) { s.combo = s.airAt && s.tick - s.airAt < 100 ? Math.min(20, s.combo + 1) : 1; s.last = b.i; if (s.combo > s.best) s.best = s.combo; if (s.combo > 1) s.points += s.combo * 2; }
        say('grab', { n: b.i, combo: s.combo });
      }
    }
    if (!hold && s.node) {
      const sp = Math.sqrt(s.vx * s.vx + s.vy * s.vy), up = sp > 0 && s.vy / sp > 0.86; s.vx *= 1.1; s.vy *= 1.1; if (up) { s.vy += 70; s.points += 3 * Math.max(1, s.combo); say('perfect', { combo: s.combo }); } else say('fling'); s.node = null; s.airAt = s.tick;
    }
    if (s.node) {
      const n = s.node; s.rope = Math.max(48, s.rope - 74 * DT); let dx = s.x - n.x, dy = s.y - n.y, d = Math.sqrt(dx * dx + dy * dy) || 1; dx /= d; dy /= d;
      let sp = Math.sqrt(s.vx * s.vx + s.vy * s.vy); sp = Math.min(660, Math.max(440, sp + 260 * DT)); const tx = -dy * s.spin, ty = dx * s.spin; s.vx = tx * sp; s.vy = ty * sp; s.x += s.vx * DT; s.y += s.vy * DT;
      dx = s.x - n.x; dy = s.y - n.y; d = Math.sqrt(dx * dx + dy * dy) || 1; s.x = n.x + (dx / d) * s.rope; s.y = n.y + (dy / d) * s.rope;
      if (s.x < 15 || s.x > W - 15) { s.x = s.x < 15 ? 15 : W - 15; s.spin = -s.spin; s.vx = -s.vx; s.vy = -s.vy; s.rope = Math.max(48, s.rope * 0.88); say('wall'); }
    } else { s.vy -= 880 * DT; s.x += s.vx * DT; s.y += s.vy * DT; if (s.x < 15 || s.x > W - 15) { s.x = s.x < 15 ? 15 : W - 15; s.vx = -s.vx * 0.82; say('wall'); } }
    if (!s.go) { if (s.y < 40) { s.y = 40; s.vy = 0; } return; }
    // pick things up
    for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; if (b.y < s.y - 60) break; if (b.got) continue; const dx = b.x - s.x, dy = b.y - s.y; if (dx * dx + dy * dy < 900) { b.got = true; s.bolts++; s.points += Math.max(1, Math.min(8, s.combo)); say('bolt', { x: b.x, y: b.y, n: Math.max(1, Math.min(8, s.combo)) }); } }
    for (const c of cells) if (!c.got && c.y > s.y - 60) { const dx = c.x - s.x, dy = c.y - s.y; if (dx * dx + dy * dy < 1500) { c.got = true; s.crush -= 330; s.points += 10; say('zap', { x: c.x, y: c.y }); } }
    for (const w of saws) if (!s.stun && w.y > s.y - 60) { const dx = s.x - w.x, dy = s.y - w.y, d2 = dx * dx + dy * dy; if (d2 < 1156) { const d = Math.sqrt(d2) || 1; s.vx = (dx / d) * 330; s.vy = -150; s.node = null; s.combo = 0; s.stun = 22; say('saw', { x: w.x, y: w.y }); } }
    const secs = s.tick * DT; s.crush += Math.min(300, 48 + secs * 2.1) * DT; if (s.crush < s.y - 620) s.crush = s.y - 620;
    if (s.y > s.top) s.top = s.y; s.score = Math.floor((s.top - 40) / 10) + s.points;
    if (s.y < s.crush + 12 || s.tick >= MAX_TICKS) { s.dead = true; say('dead'); }
  };
  return s;
}
/** A run is the list of gaps, in ticks, between presses and releases. */
export const validLog = (l) => Array.isArray(l) && l.length > 0 && l.length <= 6000 && l.every((x) => Number.isInteger(x) && x >= 0 && x <= MAX_TICKS);
export function player(seed, log) {
  const s = createRush(seed); let i = 0, next = log[0], hold = false;
  return { s, step() { while (i < log.length && s.tick >= next) { hold = !hold; i++; next += log[i]; } s.step(hold); s.ev.length = 0; } };
}
export function replay(seed, log) { const p = player(seed, log); while (!p.s.dead && p.s.tick < MAX_TICKS) p.step(); return p.s; }

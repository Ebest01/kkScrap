// Slingshot sumo on a shrinking disc. Damage makes you lighter, falling off knocks you out.
import { clamp } from './util.js';
import { stats } from './parts.js';
export const RADIUS = 420;

export function createArena({ P, r, now, ev, stat }) {
  const t0 = now() + 3, B = [], tyres = [];
  const size = P.length > 12 ? 27 : P.length > 7 ? 32 : 38;
  const outOrder = [];
  let end = 0, R = RADIUS;
  r.shuffle(P).forEach((p, i) => {
    const a = (i / P.length) * Math.PI * 2;
    B.push({ id: p.id, p, s: stats(p.parts), parts: { ...p.parts }, x: Math.cos(a) * 285, y: Math.sin(a) * 285, vx: 0, vy: 0, dmg: 0, ax: 0, ay: 0, cd: 0, alive: true, ko: 0, hitBy: null, hitAt: -9, save: true, lost: 0, think: t0 + r.range(0.6, 2), drop: 0 });
  });
  const by = Object.fromEntries(B.map((b) => [b.id, b]));
  const alive = () => B.filter((b) => b.alive);

  const fling = (b, dx, dy) => {
    const t = now(), m = Math.hypot(dx, dy);
    if (!b.alive || t < t0 || t < b.cd || m < 0.12 || end) return;
    const pow = Math.min(1, m), v = (230 + 470 * pow) * b.s.s;
    b.vx += (dx / m) * v; b.vy += (dy / m) * v;
    b.cd = t + 1.5 / b.s.r; b.ax = b.ay = 0;
    ev('fling', { id: b.id, m: pow });
  };
  const hurt = (b, nx, ny, power, from) => {
    b.dmg = Math.min(250, b.dmg + (power * 0.03) / b.s.d);
    const k = power * (0.1 + b.dmg / 190) / Math.sqrt(b.s.d);
    b.vx += nx * k; b.vy += ny * k;
    if (from) { b.hitBy = from; b.hitAt = now(); }
    // big damage knocks a part clean off, taking its stats with it
    if (b.dmg > 45 * (b.lost + 1) && b.lost < 3) {
      b.lost++;
      const have = Object.keys(b.parts);
      if (have.length) { const s = r.pick(have), id = b.parts[s][0]; delete b.parts[s]; b.s = stats(b.parts); ev('shed', { id: b.id, part: id, slot: s }); }
    }
  };
  const fall = (b) => {
    if (b.s.gnome && b.save) {
      b.save = false; b.x = b.y = 0; b.vx = b.vy = 0; b.s.gnome = false; delete b.parts.hat;
      ev('gnome', { id: b.id }); return;
    }
    b.alive = false; outOrder.unshift(b.id); b.drop = now() + 1.5;
    const killer = now() - b.hitAt < 4 && by[b.hitBy];
    if (killer && killer !== b) { killer.ko++; stat(killer.id, 'ko'); }
    ev('out', { id: b.id, x: b.x | 0, y: b.y | 0, by: killer && killer !== b ? killer.id : null });
  };
  const dropTyre = (b, x, y) => {
    if (b.alive || now() < b.drop || end) return;
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    b.drop = now() + 5;
    const t = { x: x * R, y: y * R, at: now() + 0.9, by: b.id };
    tyres.push(t); ev('tyre', { x: t.x | 0, y: t.y | 0, id: b.id });
  };
  const ai = (b) => {
    const t = now();
    if (t < b.think || t < b.cd) return;
    b.think = t + r.range(0.5, 1.7);
    const d = Math.hypot(b.x, b.y);
    if (d > R * 0.68) { const j = r.range(-0.3, 0.3); fling(b, -b.x / d - (b.y / d) * j, -b.y / d + (b.x / d) * j); return; }
    let best = null, bs = -1;
    for (const o of B) if (o.alive && o !== b) {
      const q = Math.hypot(o.x - b.x, o.y - b.y), s = Math.hypot(o.x, o.y) / R + o.dmg / 150 - q / 500 + r() * 0.5;
      if (s > bs || !best) { bs = s; best = o; }
    }
    if (best) {
      const dx = best.x + best.vx * 0.25 - b.x, dy = best.y + best.vy * 0.25 - b.y, m = Math.hypot(dx, dy) || 1, e = r.gauss() * 0.22;
      fling(b, (dx / m) + (dy / m) * e, (dy / m) - (dx / m) * e);
    }
  };
  const step = (dt) => {
    for (const b of B) if (b.alive) {
      const f = Math.exp(-dt * 2.5);
      b.vx *= f; b.vy *= f;
      const v = Math.hypot(b.vx, b.vy); if (v > 1500) { b.vx *= 1500 / v; b.vy *= 1500 / v; }
      b.x += b.vx * dt; b.y += b.vy * dt;
    }
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
      const a = B[i], b = B[j]; if (!a.alive || !b.alive) continue;
      let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= size * 2) continue;
      if (d < 0.01) { dx = 1; dy = 0; d = 1; }
      const nx = dx / d, ny = dy / d, o = (size * 2 - d) / 2;
      a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
      const va = a.vx * nx + a.vy * ny, vb = -(b.vx * nx + b.vy * ny), close = va + vb;
      if (close <= 0) continue;
      // each side is hit by the speed the other brought into the crash
      const pa = Math.max(0, va) * a.s.a, pb = Math.max(0, vb) * b.s.a;
      a.vx -= nx * va; a.vy -= ny * va; b.vx += nx * vb; b.vy += ny * vb;
      if (pa > 20) hurt(b, nx, ny, pa, a.id);
      if (pb > 20) hurt(a, -nx, -ny, pb, b.id);
      if (b.s.duck && pa > 60) { a.vx -= nx * pa * 0.35; a.vy -= ny * pa * 0.35; a.hitBy = b.id; a.hitAt = now(); }
      if (a.s.duck && pb > 60) { b.vx += nx * pb * 0.35; b.vy += ny * pb * 0.35; b.hitBy = a.id; b.hitAt = now(); }
      if (close > 90) ev('hit', { x: ((a.x + b.x) / 2) | 0, y: ((a.y + b.y) / 2) | 0, p: Math.min(1, close / 800) });
    }
  };
  return {
    B,
    input(p, m) {
      const b = by[p.id]; if (!b) return;
      const num = (v) => Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1]);
      if (num(m.aim) && b.alive) { b.ax = clamp(m.aim[0], -1, 1); b.ay = clamp(m.aim[1], -1, 1); }
      if (num(m.fling)) fling(b, clamp(m.fling[0], -1, 1), clamp(m.fling[1], -1, 1));
      if (num(m.drop)) dropTyre(b, m.drop[0], m.drop[1]);
    },
    tick(dt) {
      const t = now();
      if (t >= t0) R = RADIUS * clamp(1 - (t - t0 - 12) / 60, 0.02, 1);
      for (const b of B) if (b.p.bot && t >= t0) {
        if (b.alive) ai(b);
        else if (t > b.drop + b.think % 2) { const v = alive(); if (v.length) { const o = r.pick(v); dropTyre(b, (o.x + r.range(-70, 70)) / R, (o.y + r.range(-70, 70)) / R); } }
      }
      const n = Math.max(1, Math.ceil(dt / 0.012));
      for (let i = 0; i < n; i++) step(dt / n);
      for (const y of tyres.slice()) if (t >= y.at) {
        tyres.splice(tyres.indexOf(y), 1);
        ev('thud', { x: y.x | 0, y: y.y | 0 });
        for (const b of alive()) { const dx = b.x - y.x, dy = b.y - y.y, d = Math.hypot(dx, dy) || 1; if (d < 110) hurt(b, dx / d, dy / d, 330 * (1 - d / 160), y.by); }
      }
      for (const b of B) if (b.alive && Math.hypot(b.x, b.y) > R + size * 0.35) {
        if (alive().length === 1) { b.x *= 0.9; b.y *= 0.9; continue; }
        fall(b);
      }
      if (!end && alive().length <= 1) { end = t + 3.5; const w = alive()[0]; ev('champ', { id: w ? w.id : outOrder[0] }); }
      if (end && t >= end) this.done = true;
    },
    frame: () => ({ R: Math.round(R), b: B.map((b) => [b.id, Math.round(b.x), Math.round(b.y), Math.round(b.dmg), b.alive ? 1 : 0, Math.round(b.ax * 100) / 100, Math.round(b.ay * 100) / 100, b.lost]) }),
    pub: () => ({ t0, size, parts: Object.fromEntries(B.map((b) => [b.id, b.parts])), ko: Object.fromEntries(B.map((b) => [b.id, b.ko])), left: alive().length, tyres }),
    view(p) {
      const b = by[p.id];
      if (!b) return { v: 'wait', k: 'aw', big: 'ENJOY THE SHOW', small: 'You are in for the next one' };
      return b.alive ? { v: 'sling', k: 'sling', t0, cd: b.cd, reload: 1.5 / b.s.r, dmg: Math.round(b.dmg), won: !!end } : { v: 'drop', k: 'drop', ready: b.drop, place: B.length - outOrder.length + outOrder.indexOf(p.id) + 1, end: !!end };
    },
    /** ids from winner to first out */
    order: () => [...alive().map((b) => b.id), ...outOrder],
    kos: () => Object.fromEntries(B.map((b) => [b.id, b.ko])),
  };
}

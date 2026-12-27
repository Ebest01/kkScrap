// The big screen. One canvas, 900 units tall, as wide as the window allows.
import { GAMES } from '/shared/games/index.js';
import { PARTS, TIERS, plural } from '/shared/parts.js';
import { potAt } from '/shared/games/crush.js';
import { rng, clamp, lerp } from '/shared/util.js';
import * as A from './art.js';
import { C, INK, CREAM, text, head, bot, item, raccoon, sunburst, yard, hazard, bubble, pen, strokes, lighten } from './art.js';
import { FX } from './fx.js';
import { Model } from './model.js';
import { sfx, song } from './audio.js';

const BG = { tomato: C.tomato, pink: C.pink, teal: C.teal, yellow: C.yellow, sky: C.sky, cobalt: C.cobalt, orange: C.orange, cream: '#ffd9a0', mint: C.mint };
const LINES = {
  lobby: ['Welcome to my yard! Grab a phone and scan the square.', 'No app. No sign-up. No refunds on the smell.', 'Gran beat everyone last week. Just saying.', 'Draw your face properly. You will regret it either way.', 'All junk is good junk. Some junk is just early.'],
  crush: ['It is a perfectly safe industrial press. Probably.', 'Greed smells like hot metal.'],
  bomb: ['Sharing is caring. Share quickly.', 'If you hear ticking, it is your problem.'],
  dibs: ['Think what they think you think. Then panic.', 'The big crate is a trap. Unless it is not.'],
  slap: ['Slap the phone, not the person next to you.', 'Snap, but with a tetanus risk.'],
  eyeball: ['No counting out loud. I can hear you.', 'I have eight ducks. Or eleven. Hard to say.'],
  deadbeat: ['I fired the drummer. You are the drummer.', 'My heart does this too.'],
  rust: ['Bit of elbow grease. Bit of actual grease.', 'Treasure! Or a toaster.'],
  forgery: ['I know a guy who will buy these.', 'Art is just crime with a frame.'],
  safe: ['I did not steal these. I found them, locked.', 'Turn it like you are not guilty.'],
  vandal: ['Last place gets a marker pen. Yard rules.', 'It is not vandalism if everyone is laughing.'],
  assemble: ['Beautiful machines. Shame about what happens next.'],
  podium: ['A true champion of rubbish!', 'Again? The junk is still warm.', 'I cried. It was the diesel, but I cried.'],
};
const ease = (k) => 1 - (1 - clamp(k, 0, 1)) ** 3;
const back = (k) => { k = clamp(k, 0, 1); const c = 1.7; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
/** Evenly spread n cells in a box, choosing the row count that gives the biggest cells. */
export function cells(n, x, y, w, h, aspect = 1) {
  let best = null;
  for (let rows = 1; rows <= n; rows++) { const cols = Math.ceil(n / rows), s = Math.min(w / cols / aspect, h / rows); if (!best || s > best.s) best = { rows, cols, s }; }
  const { rows, cols, s } = best, out = [];
  for (let i = 0; i < n; i++) { const r = Math.floor(i / cols), inRow = r === rows - 1 ? n - cols * (rows - 1) : cols, c = i - r * cols; const cw = Math.min(w / cols, s * aspect * 1.25), ch = Math.min(h / rows, s * 1.2); out.push({ x: x + w / 2 + (c - (inRow - 1) / 2) * cw, y: y + h / 2 + (r - (rows - 1) / 2) * ch, s }); }
  return out;
}

export function mountStage(el, link) {
  const cv = A.canvas(10, 10), g = cv.getContext('2d'); cv.className = 'stage'; el.append(cv);
  const M = new Model(), fx = new FX(), listeners = [];
  let W = 1600; const H = 900; let mem = {}, phaseAt = 0, line = '', lineAt = 0, alive = true, last = performance.now();
  const size = () => { const r = el.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); if (!r.width) return; cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); };
  const ro = new ResizeObserver(size); ro.observe(el); size();
  const say = (k) => { const L = LINES[k]; if (L) { line = L[Math.floor(Math.random() * L.length)]; lineAt = clock; } };
  let clock = 0;

  link.on((m) => {
    const was = M.s?.phase; M.take(m);
    if (m.t === 's' && was !== m.s.phase) { phaseAt = clock; mem = {}; }
    if (m.t === 'ev') onEvent(m);
    listeners.forEach((f) => f(m, M));
  });

  function onEvent(m) {
    const p = m.id && M.p(m.id), at = m.id && mem.pos?.[m.id], X = at?.x ?? W / 2, Y = at?.y ?? H / 2;
    const S = sfx;
    switch (m.e) {
      case 'phase':
        M.frames = [];
        if (m.phase === 'intro') { S.sting(); song('play'); setTimeout(() => say(M.s?.gameId), 250); } else if (m.phase === 'play' || m.phase === 'arena') { S.whoosh(); if (m.phase === 'arena') song('arena'); } else if (m.phase === 'result') { S.good(); song('lobby'); } else if (m.phase === 'podium') { S.fanfare(); song('lobby'); say('podium'); } else { say(m.phase); S.whoosh(); }
        break;
      case 'join': S.join(); mem.joined = { id: m.who, at: clock }; fx.burst(W * 0.5, H * 0.8, 24, [C.yellow, C.tomato, C.teal], { up: 300 }); break;
      case 'bank': S.bank(); fx.say('+' + m.v, X, Y - 60, 44, C.yellow); fx.burst(X, Y, 10, [C.yellow], { k: 'bolt', s: 13 }); break;
      case 'press': case 'in': S.tap(); break;
      case 'slam': S.slam(); fx.shake(46); fx.burst(W / 2, 640, 50, [C.steel, C.yellow, INK], { v: 900, up: 200 }); setTimeout(() => { if (m.flat.length) fx.say(m.flat.length > 1 ? 'PANCAKES!' : 'PANCAKE!', W / 2, 330, 110, C.yellow, 1.7); }, 250); break;
      case 'toss': S.whoosh(); (mem.fly ??= {})[m.to] = { from: m.from, at: clock }; break;
      case 'boom': S.boom(); fx.shake(60); fx.flash(0.9); fx.burst(X, Y, 60, [C.tomato, C.yellow, INK], { v: 950 }); fx.burst(X, Y, 14, ['#4a4440'], { k: 'smoke', v: 260, g: -120, s: 34, d: 1.5 }); fx.say('KABOOM!', X, Y - 80, 90, C.yellow, 1.5); (mem.soot ??= {})[m.id] = clock; break;
      case 'picked': S.pick(); (mem.hop ??= {})[m.id] = clock; break;
      case 'reveal': S.sting(); if (m.clash) setTimeout(() => { S.bad(); fx.shake(16); }, 900); break;
      case 'card': S.tick(); mem.cardAt = clock; break;
      case 'slap': if (m.ok) { m.first ? S.good() : S.pick(); if (m.first) { fx.shake(18); fx.ring(W / 2, 360, 340, CREAM); } } else S.bad(); fx.say(m.ok ? '+' + m.pts : '-2', X, Y - 122, 50, m.ok ? C.yellow : CREAM); (mem.hop ??= {})[m.id] = clock; break;
      case 'ask': case 'rub': S.sting(); break;
      case 'rain': S.whoosh(); break;
      case 'count': S.good(); fx.shake(14); break;
      case 'tap': (mem.hop ??= {})[m.id] = clock; break;
      case 'verdict': S.sting(); break;
      case 'found': m.first ? S.good() : S.pick(); (mem.hop ??= {})[m.id] = clock; if (m.first) fx.say('FIRST!', X, Y - 70, 44, C.yellow); break;
      case 'wrong': S.bad(); fx.say('NOPE', X, Y - 70, 40, CREAM); break;
      case 'unrust': S.good(); fx.burst(W / 2, 380, 60, ['#a5522a', '#c9713c', '#7c3a1c'], { v: 700 }); break;
      case 'crack': S.click(1); S.pick(); fx.burst(X, Y, 10, [C.yellow]); break;
      case 'open': S.good(); fx.burst(X, Y, 34, [C.yellow], { k: 'bolt', s: 16 }); if (m.first) fx.say('CRACKED IT!', X, Y - 110, 54, C.yellow, 1.5); break;
      case 'jam': S.bad(); break;
      case 'bolt': S.bolt(); fx.ring(X, Y - 60, 130, C.yellow); fx.burst(X, Y - 60, 14, [C.yellow, C.steel], { v: 380 }); (mem.hop ??= {})[m.id] = clock; break;
      case 'spray': S.spray(); break;
      case 'fling': S.whoosh(); break;
      case 'hit': { const q = iso(m.x, m.y); S.hit(m.p); fx.shake(6 + m.p * 26); fx.burst(q.x, q.y - 50, 6 + Math.round(m.p * 20), [CREAM, C.yellow, C.tomato], { v: 300 + m.p * 600 }); if (m.p > 0.75) fx.say(['BONK!', 'CLANG!', 'WALLOP!', 'CRUNCH!'][Math.floor(Math.random() * 4)], q.x, q.y - 130, 54, C.yellow); break; }
      case 'shed': { S.bolt(); const q = pos(m.id); if (q) fx.add({ k: 'fn', x: q.x, y: q.y - 80, vx: (Math.random() - 0.5) * 700, vy: -700, g: 1500, d: 1.4, vr: 9, fn: (G, o) => item(G, m.part, o.x, o.y, 70, o.r) }); break; }
      case 'gnome': { const q = iso(0, 0); S.good(); fx.say('GNOME SAVED YOU!', q.x, q.y - 160, 52, C.mint, 1.6); fx.ring(q.x, q.y, 200, C.mint); break; }
      case 'out': { S.fall(); setTimeout(() => S.slam(), 420); const q = iso(m.x, m.y), pl = p && { ...p }; const behind = m.y < 0; fx.add({ k: 'fn', x: q.x, y: q.y, vx: Math.sign(m.x || 1) * 160, vy: -260, g: 1900, d: 0.95, vr: 8, behind, fn: (G, o, k) => { if (pl) { head(G, pl, o.x, o.y - 40, 90 * (1 - k * 0.6), o.r); } } }); fx.shake(24); (mem.feed ??= []).push({ at: clock, a: m.by && M.p(m.by)?.name, b: p?.name || '' }); break; }
      case 'tyre': S.fall(); (mem.tyres ??= []).push({ ...m, at: clock }); break;
      case 'thud': { const q = iso(m.x, m.y); S.slam(); fx.shake(22); fx.ring(q.x, q.y, 170, CREAM); fx.burst(q.x, q.y, 18, [INK, C.steel], { v: 500, up: 200 }); break; }
      case 'champ': S.fanfare(); fx.flash(0.7); mem.champ = m.id; mem.champAt = clock; break;
    }
  }

  /* ---------- shared bits ---------- */
  const P = () => M.list;
  const hop = (id) => { const h = mem.hop?.[id]; if (h === undefined) return 0; const k = (clock - h) / 0.28; return k < 1 ? Math.sin(k * Math.PI) * 26 : 0; };
  const setPos = (id, x, y) => { (mem.pos ??= {})[id] = { x, y }; };
  const name = (p, x, y, max, s = 24, fill = CREAM) => text(g, p.name, x, y, s, { max, fill, stroke: s * 0.3 });
  const title = (str, y = 74, s = 56, fill = CREAM) => text(g, str, W / 2, y, s, { max: W - 430, fill, stroke: s * 0.26, drop: 8 });
  function timer(until, total) {
    const left = until - M.T; if (left < 0 || !until) return;
    const x = W - 80, y = 80, k = clamp(left / total, 0, 1), hot = left < 3.5, r = hot ? 50 + Math.sin(clock * 16) * 4 : 48;
    g.beginPath(); g.arc(x, y, r + 7, 0, 7); g.fillStyle = INK; g.fill();
    g.beginPath(); g.moveTo(x, y); g.arc(x, y, r - 2, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.fillStyle = hot ? C.tomato : C.yellow; g.fill();
    g.beginPath(); g.arc(x, y, r * 0.66, 0, 7); g.fillStyle = CREAM; g.fill(); text(g, Math.ceil(left), x, y, 40);
    const n = Math.ceil(left); if (hot && mem.tock !== n) { mem.tock = n; sfx.tick(); }
  }
  function chip() {
    const s = M.s, { R } = pen(g, 5), n = s.phase === 'arena' ? 'FINALE' : `ROUND ${s.round}/${s.rounds}`;
    R(28, 34, 210, 58, 12, INK, 0); text(g, n, 133, 64, 28, { fill: C.yellow, max: 180 });
  }
  function rowOfHeads(y, o = {}) {
    const L = P(), c = cells(L.length, 40, y - 90, W - 80, o.h || 180, o.aspect || 1.05);
    L.forEach((p, i) => { const q = c[i], s = Math.min(o.max || 130, q.s * 0.78), yy = q.y - hop(p.id); setPos(p.id, q.x, yy); g.globalAlpha = o.dim?.(p) ? 0.45 : 1; head(g, p, q.x, yy, s, o.rot?.(p) || 0); g.globalAlpha = 1; name(p, q.x, q.y + s * 0.62, q.s * 1.05, Math.min(24, s * 0.24)); if (o.tag) o.tag(p, q.x, yy - s * 0.66, s); });
  }
  const badge = (str, x, y, fill = CREAM, size = 28) => { g.font = `${size}px Bungee`; const w = Math.max(g.measureText(str).width + 26, size * 1.6); pen(g, 4).R(x - w / 2, y - size * 0.75, w, size * 1.5, 10, fill); text(g, str, x, y, size); };
  const kk = (x, y, s, tail = -1, max = 380) => { const on = clock - lineAt < 5.5 && line; raccoon(g, x, y, s, clock, on && clock - lineAt < 2.2); if (on) bubble(g, line, tail < 0 ? x + s * 0.5 : x - s * 0.5, y - s * 0.3, max, 26, tail); };
  const status = (y, ids, yes = '✓') => rowOfHeads(y, { tag: (p, x, yy, s) => { if (ids.includes(p.id)) { g.beginPath(); g.arc(x + s * 0.4, yy + s * 0.2, 19, 0, 7); g.fillStyle = C.mint; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); pen(g, 6).L([x + s * 0.4 - 8, yy + s * 0.2, x + s * 0.4 - 2, yy + s * 0.2 + 7, x + s * 0.4 + 9, yy + s * 0.2 - 7]); } } });

  /* ---------- scenes ---------- */
  const scene = {
    lobby(s) { sunburst(g, W, H, C.yellow, clock); yard(g, W, H, clock, 150); if (!s.players.length) { if (clock - lineAt > 7) say('lobby'); kk(W * 0.52, 455, 230, -1, W * 0.3); } },
    intro(s) {
      const G = GAMES[s.gameId], k = clock - phaseAt; sunburst(g, W, H, BG[G.color], clock * 3); yard(g, W, H, clock, 170);
      hazard(g, 0, 0, W, 34, clock); chip();
      const z = back(k / 0.45);
      g.save(); g.translate(W / 2, 290); g.rotate(-0.04); g.scale(z, z); text(g, G.name, 0, 0, 190, { max: W - 160, fill: CREAM, stroke: 42, drop: 22 }); g.restore();
      if (k > 0.45) { g.save(); g.translate(W / 2, 430); g.rotate(0.012); const q = ease((k - 0.45) / 0.3); g.scale(q, 1); g.font = '44px Bungee'; const w = Math.min(W - 160, g.measureText(G.tag).width + 60); pen(g, 6).R(-w / 2, -38, w, 76, 12, C.yellow); text(g, G.tag, 0, 0, 44, { max: w - 40 }); g.restore(); }
      if (k > 0.9) { g.globalAlpha = ease((k - 0.9) / 0.4); wrap(G.how, W / 2, 560, W - 260, 40, CREAM); g.globalAlpha = 1; }
      if (s.round === s.rounds) text(g, 'LAST ROUND: DOUBLE SCRAP!', W / 2, 668, 38, { fill: C.yellow, stroke: 12, max: W - 200, rot: Math.sin(clock * 5) * 0.015 });
      kk(130, 760, 220);
    },
    crush(s, q) {
      const T = M.T, hot = q.stage === 'press', e = hot ? T - q.start : 0; sunburst(g, W, H, C.tomato, clock); chip(); if (q.stage === 'ready') title('CRUSH ' + q.n + '/' + q.of);
      const L = P(), n = L.length, { R, L: ln } = pen(g, 7);
      const danger = clamp(e / 9, 0, 1);
      let y = hot ? 330 + danger * 60 + Math.sin(clock * 50) * danger * 7 : q.stage === 'ready' ? 300 : 0;
      if (q.stage === 'slam') { const k = q.until - 4; const u = clamp((T - k) / 0.09, 0, 1); y = lerp(380, 556, u); if (T - k > 1.9) y = lerp(556, 300, ease((T - k - 1.9) / 0.8)); }
      // slab
      R(W * 0.1, 652, W * 0.8, 44, 8, C.dark); hazard(g, W * 0.1 + 6, 658, W * 0.8 - 12, 16, 0);
      const c = cells(n, W * 0.13, 0, W * 0.74, 100, 0.9), f = cells(n, 40, 720, W - 80, 170, 1.05);
      L.forEach((p, i) => {
        const h = q.hold[p.id] || { s: 'out' }, on = h.s === 'in' || h.s === 'flat', hs = Math.min(110, (W * 0.74) / n * 0.95, 110);
        const tx = on ? W / 2 + (i - (n - 1) / 2) * Math.min(150, (W * 0.74) / n) : f[i].x, ty = on ? 652 - hs * 0.46 : f[i].y - 12;
        const m = ((mem.at ??= {})[p.id] ??= { x: tx, y: ty }); m.x += (tx - m.x) * 0.22; m.y += (ty - m.y) * 0.22; setPos(p.id, m.x, m.y);
        const sq = h.s === 'flat' && q.stage === 'slam' && T > q.until - 3.93;
        const jit = on && hot ? (Math.random() - 0.5) * danger * 9 : 0;
        head(g, p, m.x + jit, sq ? 652 - 13 : m.y, on ? hs : Math.min(108, f[i].s * 0.7), 0, sq ? 1.45 : 1, sq ? 0.2 : 1);
        if (!on) { name(p, m.x, m.y + 66, f[i].s * 1.05, 22); if (h.s === 'banked') badge('+' + h.v, m.x, m.y - 66, C.yellow, 26); else if (q.stage === 'ready') badge('HOLD!', m.x, m.y - 66 + Math.sin(clock * 8 + i) * 4, CREAM, 20); }
       
      });
      // the press
      R(W / 2 - 60, 100, 120, y - 190, 6, C.steel); ln([W / 2 - 25, 120, W / 2 - 25, y - 110], '#fff', 8);
      R(W * 0.09, y - 110, W * 0.82, 206 - 100, 12, hot ? lighten(C.tomato, -0.25 * (1 - danger)) : C.dark); hazard(g, W * 0.09 + 8, y - 34, W * 0.82 - 16, 26, hot ? clock * (1 + e) : 0);
      const pot = hot ? potAt(e) : q.stage === 'slam' ? q.was : 0;
      if (q.stage !== 'ready') { const z = 92 + (hot ? Math.min(60, pot / 6) : 0); text(g, pot, W / 2, y - 180, z, { fill: C.yellow, stroke: 22, drop: 8 }); if (q.stage === 'slam') badge('IT WAS WORTH', W / 2, y - 260, CREAM, 24); } else { text(g, 'HOLD YOUR BUTTON', W / 2, 460, 60, { fill: CREAM, stroke: 16, max: W - 200 }); timer(q.until, 4); }
      if (hot) { const b = Math.floor(e * (2 + e * 0.7)); if (mem.b !== b) { mem.b = b; sfx.climb(e / 6); } }
    },
    bomb(s, q) {
      sunburst(g, W, H, C.pink, clock); chip(); title('HOT BOMB ' + q.n + '/' + q.of);
      const L = P(), n = L.length, cx = W / 2, cy = 465, rx = Math.min(W * 0.4, 560), ry = 262, hs = clamp(1300 / n, 74, 150), pos = {};
      L.forEach((p, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; pos[p.id] = { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry }; });
      L.forEach((p) => {
        const has = q.bombs.some((b) => b.at === p.id), o = pos[p.id], j = has ? Math.sin(clock * 40) * 5 : 0; setPos(p.id, o.x, o.y);
        const soot = mem.soot?.[p.id] !== undefined; head(g, p, o.x + j, o.y, hs * (has ? 1.15 : 1), has ? Math.sin(clock * 30) * 0.08 : 0);
        if (soot) { g.globalAlpha = 0.62; g.fillStyle = INK; g.beginPath(); g.roundRect(o.x - hs * 0.46, o.y - hs * 0.46, hs * 0.92, hs * 0.92, hs * 0.2); g.fill(); g.globalAlpha = 1; pen(g, 5).O(o.x - hs * 0.17, o.y - 4, hs * 0.08, '#fff', 0); pen(g, 5).O(o.x + hs * 0.17, o.y - 4, hs * 0.08, '#fff', 0); }
        name(p, o.x, o.y + hs * 0.64, hs * 1.7, 22); badge(q.score[p.id] ?? 0, o.x, o.y + hs * 0.64 + 34, (q.score[p.id] ?? 0) < 0 ? C.tomato : C.yellow, 20);
      });
      for (const b of q.bombs) {
        const to = pos[b.at], fl = mem.fly?.[b.at]; if (!to) continue; let x = to.x + hs * 0.42, y = to.y - hs * 0.32;
        const k = fl ? (clock - fl.at) / 0.3 : 1; if (k < 1 && pos[fl.from]) { x = lerp(pos[fl.from].x, x, k); y = lerp(pos[fl.from].y, y, k) - Math.sin(k * Math.PI) * 170; }
        const age = M.T - b.born; bombArt(g, x, y, 58 + Math.sin(clock * (8 + age * 2.4)) * (3 + age * 0.55), clock, age);
        const nt = Math.floor(age * (1.6 + age * 0.17)); if (b === q.bombs[0] && mem.nt !== nt) { mem.nt = nt; sfx.tick(); }
      }
      if (q.stage === 'smoke') text(g, q.n < q.of ? 'ANOTHER ONE...' : 'PHEW.', cx, cy, 70, { fill: CREAM, stroke: 18 }); else if (q.bombs.length === 1 && M.p(q.bombs[0].at)) text(g, M.p(q.bombs[0].at).name + ' HAS IT!', cx, cy, 58, { fill: CREAM, stroke: 16, max: rx * 1.1 });
    },
    dibs(s, q) {
      sunburst(g, W, H, C.teal, clock); chip(); title(q.n === q.of ? 'DIBS: DOUBLE CRATES!' : 'DIBS ' + q.n + '/' + q.of);
      const n = q.crates.length, show = q.stage === 'show', k = show ? M.T - (q.until - 4.5) : 0, cs = Math.min(230, (W - 100) / n - 16), cy = 330;
      const cx = (i) => W / 2 + (i - (n - 1) / 2) * (cs + 20), who = {}; if (show) for (const id in q.pick) (who[q.pick[id]] ??= []).push(id);
      q.crates.forEach((v, i) => {
        const w = who[i] || [], open = k > 0.9, win = open && w.length === 1, bad = open && w.length > 1; const j = bad && k < 1.4 ? Math.sin(clock * 60) * 7 : 0;
        crate(g, cx(i) + j, cy + (win ? -14 : 0), cs, win ? C.yellow : bad ? '#8b8078' : '#e0a45c'); text(g, v, cx(i) + j, cy, cs * 0.36, { fill: CREAM, stroke: cs * 0.09, max: cs * 0.84 });
        badge(String.fromCharCode(65 + i), cx(i), cy + cs * 0.62, CREAM, 26); if (bad) pen(g, 18).L([cx(i) - cs * 0.32, cy - cs * 0.32, cx(i) + cs * 0.32, cy + cs * 0.32], C.tomato, 20), pen(g, 18).L([cx(i) + cs * 0.32, cy - cs * 0.32, cx(i) - cs * 0.32, cy + cs * 0.32], C.tomato, 20);
        if (win && !mem['w' + q.n + i]) { mem['w' + q.n + i] = 1; fx.burst(cx(i), cy, 24, [C.yellow], { k: 'bolt', s: 15 }); fx.say('+' + v, cx(i), cy - cs * 0.6, 56, C.yellow, 1.6); }
      });
      if (!show) { status(730, q.ready); timer(q.until, 10); } else {
        const L = P(), f = cells(L.length, 40, 640, W - 80, 180, 1.05);
        L.forEach((p, i) => { const c = q.pick[p.id], grp = who[c] || []; let x = f[i].x, y = f[i].y; if (c !== undefined) { const a = grp.indexOf(p.id), u = ease(k / 0.7), per = Math.min(3, grp.length), row = Math.floor(a / 3); x = lerp(x, cx(c) + ((a % 3) - (per - 1) / 2) * cs * 0.4, u); y = lerp(y, cy + cs * 0.62 + 90 + row * 74, u); } const s = Math.min(88, f[i].s * 0.75); setPos(p.id, x, y); head(g, p, x, y, s, c !== undefined && grp.length > 1 && k > 0.9 ? Math.sin(clock * 20 + i) * 0.15 : 0); name(p, x, y + s * 0.62, c !== undefined && grp.length > 1 ? cs * 0.38 : 130, 18); });
      }
    },
    slap(s, q) {
      sunburst(g, W, H, C.yellow, clock); chip(); title('SLAP THE PAIRS'); const cy = 370, age = clock - (mem.cardAt ?? 0), z = back(age / 0.16);
      const card = (id, x, y, sz, rot, hot) => { g.save(); g.translate(x, y); g.rotate(rot); pen(g, 8).R(-sz / 2, -sz / 2, sz, sz, sz * 0.1, hot ? '#fff' : CREAM); item(g, id, 0, 0, sz * 0.78); g.restore(); };
      if (q.prev) card(q.prev, W / 2 - 330, cy + 30, 230, -0.08); if (q.item) card(q.item, W / 2 + 30, cy, 400 * z, 0.03, q.match && q.order.length);
      text(g, 'BEFORE', W / 2 - 330, cy + 175, 26, { fill: CREAM, stroke: 9 });
      if (q.match && q.order.length) { const p = M.p(q.order[0]); if (p) { head(g, p, W / 2 + 330, cy - 40, 170, Math.sin(clock * 18) * 0.1); text(g, 'FASTEST!', W / 2 + 330, cy + 78, 34, { fill: C.tomato, stroke: 10, strokec: CREAM }); } } else text(g, q.left + ' LEFT', W / 2 + 340, cy, 32, { fill: CREAM, stroke: 11 });
      rowOfHeads(750, { h: 170, tag: (p, x, y) => badge(q.score[p.id], x, y + 4, CREAM, 24) });
    },
    eyeball(s, q) {
      sunburst(g, W, H, C.sky, clock); chip(); const nm = plural(q.target).toUpperCase();
      if (q.stage === 'ask') { text(g, 'COUNT THE', W / 2, 190, 60, { fill: CREAM, stroke: 16 }); item(g, q.target, W / 2, 440, 330 + Math.sin(clock * 6) * 14, Math.sin(clock * 3) * 0.08); text(g, nm, W / 2, 690, 96, { fill: C.yellow, stroke: 26, drop: 10, max: W - 200 }); return; }
      if (q.stage === 'rain') {
        const t = M.T - q.start, r = rng(q.seed), all = []; const add = (id, c) => { for (let i = 0; i < c; i++) all.push({ id, x: r.range(70, W - 70), d: r.range(0, 3.6), v: r.range(330, 520), r: r.range(-3, 3), s: r.range(82, 118), a: r() * 6 }); };
        add(q.target, q.fall); q.others.forEach(([id, c]) => add(id, c)); const o = rng(q.seed + 1).shuffle(all);
        for (const b of o) { const y = -80 + (t - b.d) * b.v; if (y > -90 && y < H + 90) { const S = A.sprite(b.id); g.save(); g.translate(b.x, y); g.rotate(b.a + b.r * t); g.drawImage(S, -b.s / 2, -b.s / 2, b.s, b.s); g.restore(); } }
        badge('COUNT: ' + nm, W / 2, 64, CREAM, 30); return;
      }
      if (q.stage === 'guess') { title('HOW MANY ' + nm + '?'); item(g, q.target, W / 2, 360, 300, Math.sin(clock * 2) * 0.1); text(g, '?', W / 2 + 230, 360, 200, { fill: C.yellow, stroke: 34 }); status(730, q.ready); timer(q.until, 10); return; }
      item(g, q.target, W / 2 - 190, 280, 230); text(g, q.fall, W / 2 + 90, 280, 230, { fill: C.yellow, stroke: 40, drop: 14 });
      text(g, 'THERE WERE', W / 2, 110, 46, { fill: CREAM, stroke: 14 });
      rowOfHeads(660, { h: 260, tag: (p, x, y, z) => { const v = q.guess[p.id]; badge(v ?? '-', x, y, v === q.fall ? C.mint : CREAM, 32); text(g, '+' + q.gain[p.id], x, y + z * 1.62, 26, { fill: C.yellow, stroke: 9 }); } });
    },
    deadbeat(s, q) {
      const T = M.T, b = (T - q.start) / q.period, n = Math.floor(b), hush = b >= q.lead - 0.5 && q.stage === 'beat', ph = b - n;
      sunburst(g, W, H, hush ? '#16245c' : C.cobalt, clock); chip();
      if (q.stage === 'beat') {
        if (n !== mem.beat && n >= 0 && n < q.lead) { mem.beat = n; sfx.drum(n % 4 === 0); song(null); }
        title(hush ? 'KEEP GOING...' : 'TAP ALONG!');
        if (!hush) { const z = 1 + (b >= 0 ? (1 - ph) ** 3 * 0.18 : 0); g.save(); g.translate(W / 2, 390); g.scale(z, z); drum(g); g.restore(); for (let i = 0; i < q.lead; i++) { g.beginPath(); g.arc(W / 2 + (i - (q.lead - 1) / 2) * 62, 610, i <= n ? 22 : 16, 0, 7); g.fillStyle = i <= n ? C.yellow : 'rgba(255,255,255,.3)'; g.fill(); } } else { raccoon(g, W / 2, 400, 330, clock); text(g, 'shhh', W / 2 + 250, 270, 60, { fill: C.sky, rot: 0.12 + Math.sin(clock * 2) * 0.05 }); }
        rowOfHeads(750, { h: 170 });
      } else {
        title('WHO KEPT TIME?'); const L = P().slice().sort((x, y) => (q.err[x.id] ?? 999) - (q.err[y.id] ?? 999)), rh = Math.min(84, 700 / L.length), x0 = 330, x1 = W - 260, span = q.hush;
        for (let i = 0; i < q.hush; i++) { const x = lerp(x0, x1, i / (span - 0.5)); pen(g).L([x, 130, x, 130 + rh * L.length], 'rgba(255,255,255,.35)', 4); }
        L.forEach((p, i) => { const y = 130 + rh * (i + 0.5); head(g, p, 90, y, rh * 0.86); text(g, p.name, 150, y, 24, { align: 'left', fill: CREAM, max: 160 }); (q.lanes[p.id] || []).forEach((v) => { const x = lerp(x0, x1, v / (span - 0.5)); if (x < x1 + 20) { g.beginPath(); g.arc(x, y, rh * 0.2, 0, 7); g.fillStyle = p.color; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); } }); const e = q.err[p.id]; badge(e >= 999 ? 'ASLEEP' : '±' + e + 'ms', W - 130, y, i ? CREAM : C.yellow, Math.min(28, rh * 0.36)); });
      }
    },
    rust(s, q) {
      sunburst(g, W, H, C.orange, clock); chip(); title('RUST BUCKET ' + q.n + '/' + q.of); const sh = q.stage === 'show';
      g.save(); g.translate(W / 2, 370 + (sh ? 0 : Math.sin(clock * 3) * 6)); if (sh) { item(g, q.item, 0, 0, 380 * back((M.T - (q.until - 3.2)) / 0.35)); } else rustBlob(g, 190, clock); g.restore();
      if (sh) text(g, PARTS[q.item].name, W / 2, 610, 64, { fill: C.yellow, stroke: 18, max: W - 200 }); else { text(g, 'WHAT IS IT?', W / 2, 370, 56, { fill: CREAM, stroke: 16 }); timer(q.until, 13); }
      rowOfHeads(750, { h: 170, tag: (p, x, y, z) => { if (q.done.includes(p.id)) badge('+' + q.gain[p.id], x, y, C.mint, 24); else if ((q.lock[p.id] || 0) > M.T) badge('OOPS', x, y, C.tomato, 22); }, dim: (p) => sh && !q.done.includes(p.id) });
    },
    forgery(s, q) {
      sunburst(g, W, H, '#ffb561', clock); chip();
      const frame = (x, y, z, fill = '#fff') => { pen(g, 7).R(x - z / 2 - 14, y - z / 2 - 14, z + 28, z + 28, 8, C.yellow); pen(g, 5).R(x - z / 2, y - z / 2, z, z, 4, fill); };
      if (q.stage === 'look') { title('MEMORISE THIS MASTERPIECE'); frame(W / 2, 440, 460); item(g, q.item, W / 2, 440, 400); text(g, PARTS[q.item].name, W / 2, 750, 60, { fill: CREAM, stroke: 18 }); timer(q.until, 5); } else if (q.stage === 'draw') { title('NOW FAKE IT!'); frame(W / 2, 370, 380); text(g, '?', W / 2, 370, 260, { fill: C.tomato, rot: Math.sin(clock * 3) * 0.1 }); status(740, q.ready); timer(q.until, 30); } else {
        const sh = q.stage === 'show', art = sh ? q.art.slice().sort((a, b) => b.n - a.n) : q.art; title(sh ? 'THE MASTER FORGER' : 'VOTE FOR THE BEST FAKE');
        const c = cells(art.length, 30, 130, W - 60, 740, 1.08);
        art.forEach((a, i) => { const z = c[i].s * 0.66, y = c[i].y - c[i].s * 0.05; frame(c[i].x, y, z, '#fffdf6'); strokes(g, a.s, c[i].x - z / 2, y - z / 2, z); if (sh) { const p = M.p(a.id); if (p) name(p, c[i].x, y + z * 0.67, c[i].s, Math.min(30, z * 0.14)); badge(a.n + (a.n === 1 ? ' VOTE' : ' VOTES'), c[i].x, y - z * 0.6, a.n && a.n === art[0].n ? C.mint : CREAM, clamp(z * 0.1, 16, 26)); } else badge(i + 1, c[i].x - z * 0.52, y - z * 0.52, CREAM, 30); });
        if (sh) { item(g, q.item, W - 90, H - 90, 130); } else timer(q.until, 18);
      }
    },
    safe(s, q) {
      sunburst(g, W, H, C.mint, clock); chip(); title('CRACK THREE NUMBERS'); const L = P(), c = cells(L.length, 30, 130, W - 60, 740, 0.9);
      L.forEach((p, i) => { const { x, y } = c[i], z = c[i].s * 0.78, n = q.n[p.id] ?? 0, open = n >= 3, jam = (q.jam[p.id] || 0) > M.T, { R, O, L: ln } = pen(g, 6); setPos(p.id, x, y);
        const j = jam ? Math.sin(clock * 60) * 6 : 0; R(x - z / 2 + j, y - z / 2, z, z * 0.86, z * 0.07, open ? '#3b3430' : p.color);
        if (open) { for (let b = 0; b < 7; b++) A.bolt(g, x - z * 0.28 + ((b * 37) % 100) / 100 * z * 0.56, y + z * 0.2 - (b % 3) * z * 0.09, z * 0.07, b); head(g, p, x, y - z * 0.1, z * 0.46, Math.sin(clock * 6 + i) * 0.1); badge(q.t[p.id].toFixed(1) + 's', x, y - z * 0.5, C.yellow, clamp(z * 0.12, 18, 34)); } else { R(x - z * 0.42 + j, y - z * 0.42, z * 0.84, z * 0.7, z * 0.04, lighten(p.color, 0.25)); O(x - z * 0.14 + j, y - z * 0.06, z * 0.2, CREAM); const a = clock * (i % 2 ? 1.4 : -1.2) + i; ln([x - z * 0.14 + j, y - z * 0.06, x - z * 0.14 + j + Math.cos(a) * z * 0.15, y - z * 0.06 + Math.sin(a) * z * 0.15]); for (let k = 0; k < 3; k++) O(x + z * 0.24 + j, y - z * 0.24 + k * z * 0.18, z * 0.06, k < n ? C.mint : jam ? C.tomato : INK, 4); }
        if (!open) head(g, p, x - z * 0.44, y + z * 0.36, z * 0.3); name(p, x, y + z * 0.5, z * 1.05, clamp(z * 0.12, 18, 30)); });
      timer(q.until, 45);
    },
    result(s) {
      const k = clock - phaseAt, L = s.last; sunburst(g, W, H, C.teal, clock); yard(g, W, H, clock, 90); chip(); title(GAMES[L.game].name + ' RESULTS'); if (L.mul > 1) badge('DOUBLE SCRAP', W / 2, 128, C.yellow, 24);
      const sort = k > 3.1, rows = L.rows.slice(), order = sort ? rows.slice().sort((a, b) => b.to - a.to) : rows; const cols = rows.length > 8 ? 2 : 1, per = Math.ceil(rows.length / cols), rh = Math.min(92, 660 / per), cw = Math.min(980, (W - 80) / cols - 20);
      if (sort && !mem.sorted) { mem.sorted = 1; sfx.whoosh(); }
      rows.forEach((r, i) => {
        const p = M.p(r.id); if (!p) return; const d = k - 0.25 - (rows.length - 1 - i) * 0.09; if (d < 0) return; const to = order.indexOf(r), col = Math.floor(to / per), ty = 160 + rh * ((to % per) + 0.5), tx = W / 2 + (col - (cols - 1) / 2) * (cw + 20);
        const m = ((mem.at ??= {})[r.id] ??= { x: tx + 500, y: ty }); m.x += (tx - m.x) * 0.17; m.y += (ty - m.y) * 0.15; const x = m.x - cw / 2, y = m.y, sc = Math.round(lerp(r.from, r.to, ease((k - 1.5) / 1.2)));
        pen(g, 5).R(x, y - rh * 0.42, cw, rh * 0.84, 14, to === 0 ? C.yellow : CREAM); text(g, to + 1, x + 34, y, rh * 0.4); head(g, p, x + 112, y - 3, rh * 0.8);
        const wide = cw > 640; text(g, p.name, x + 160, wide ? y : y - rh * 0.16, rh * 0.34, { align: 'left', max: wide ? cw * 0.3 : cw * 0.4 }); if (wide) text(g, r.label, x + cw * 0.6, y, rh * 0.27, { body: true, max: cw * 0.22 }); else text(g, r.label, x + 160, y + rh * 0.2, rh * 0.22, { body: true, align: 'left', max: cw * 0.38 });
        text(g, sc, x + cw - 24, y, rh * 0.44, { align: 'right' }); if (k > 1.1 && k < 3.4) badge('+' + r.win, x + cw - (wide ? 160 : 140), y, C.mint, rh * 0.28);
      });
    },
    parts(s) {
      sunburst(g, W, H, C.orange, clock); yard(g, W, H, clock, 70); chip(); title('BOLT IT ON!'); const L = P(), c = cells(L.length, 20, 120, W - 40, 740, 0.82);
      L.forEach((p, i) => { const o = s.offers[p.id], { x, y } = c[i], z = c[i].s, h = hop(p.id); setPos(p.id, x, y); bot(g, p, x, y + z * 0.38 - h, z * 0.7, { t: clock, seed: i, flip: false }); name(p, x, y + z * 0.45, z * 0.85, clamp(z * 0.08, 16, 30)); if (o) { if (o.got !== null) { const [id, tier] = o.cards[o.got]; badge(TIERS[tier] + ' ' + PARTS[id].name.toUpperCase(), x, y - z * 0.47, tier === 3 ? C.yellow : tier === 2 ? '#e8f1f6' : '#dba27b', clamp(z * 0.045, 13, 20)); } else badge('CHOOSING...', x, y - z * 0.47, CREAM, clamp(z * 0.045, 13, 20)); } });
      timer(s.until, 12);
    },
    vandal(s) {
      sunburst(g, W, H, C.pink, clock); chip(); const v = M.p(s.vandal.on), b = M.p(s.vandal.by); if (!v || !b) return; title('REVENGE TIME!', 74, 64); head(g, v, W / 2, 450, 560, Math.sin(clock * 1.5) * 0.02); text(g, v.name + ' (1ST PLACE)', W / 2, 800, 42, { fill: CREAM, stroke: 13, max: W * 0.55 });
      const a = clock * 6; head(g, b, W / 2 + 390 + Math.sin(a) * 6, 560, 190, 0.12); sprayCan(g, W / 2 + 300 + Math.sin(a) * 12, 500 + Math.cos(a * 1.3) * 12); text(g, b.name, W / 2 + 390, 690, 34, { fill: CREAM, stroke: 11, max: 230 }); kk(125, 740, 210, -1, 260); if (!s.vandal.fin) timer(s.until, 16);
      const vv = v.faceRef?.v; if (mem.vv !== vv) { if (mem.vv !== undefined) sfx.spray(); mem.vv = vv; }
    },
    assemble(s) {
      const k = clock - phaseAt; sunburst(g, W, H, C.tomato, clock * 2); yard(g, W, H, clock, 60); hazard(g, 0, 0, W, 30, clock); const L = P().slice().sort((a, b) => a.score - b.score), c = cells(L.length, 20, 205, W - 40, 665, 0.82); title('SCRAPYARD SUMO', 92, 78, C.yellow);
      L.forEach((p, i) => { const d = k - 0.3 - i * (3.2 / L.length); if (d < 0) return; const u = back(d / 0.4), { x, y } = c[i], z = c[i].s; if (!mem['d' + i]) { mem['d' + i] = 1; sfx.hit(0.6); fx.shake(12); } bot(g, p, x, y + z * 0.38 - (1 - Math.min(1, u)) * 600, z * 0.66 * Math.min(1.05, u), { t: clock, seed: i }); name(p, x, y + z * 0.45, z * 0.85, clamp(z * 0.08, 16, 32)); });
      if (k > 4) text(g, 'LAST BOT STANDING WINS BIG', W / 2, 168, 32, { fill: CREAM, stroke: 10, max: W - 100 });
    },
    arena(s, q) {
      const F = frame(); g.fillStyle = '#2b1d33'; g.fillRect(0, 0, W, H);
      const o = iso(0, 0), sc = isoScale(), R = F ? F.R : 420;
      // shredder teeth turning in the pit
      for (let r = 0; r < 4; r++) { g.fillStyle = r % 2 ? '#3d2a48' : '#51365f'; const rad = 980 - r * 110; g.beginPath(); for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2 + clock * (r % 2 ? 0.16 : -0.16), d = i % 2 ? rad : rad - 60; g.lineTo(o.x + Math.cos(a) * d * sc, o.y + 60 + Math.sin(a) * d * sc * 0.62); } g.fill(); }
      const rx = R * sc, ry = rx * 0.62, wob = Math.sin(clock * 30) * (R < 200 ? 2 : 0);
      drawBehind(true);
      g.fillStyle = INK; g.beginPath(); g.ellipse(o.x, o.y + 64, rx + 6, ry + 6, 0, 0, 7); g.fill(); g.fillRect(o.x - rx - 6, o.y, (rx + 6) * 2, 64); g.fillStyle = '#7c4a26'; g.beginPath(); g.ellipse(o.x, o.y + 54, rx, ry, 0, 0, Math.PI); g.lineTo(o.x - rx, o.y); g.lineTo(o.x + rx, o.y); g.fill();
      g.beginPath(); g.ellipse(o.x + wob, o.y, rx, ry, 0, 0, 7); g.fillStyle = C.yellow; g.fill(); g.lineWidth = 7; g.strokeStyle = INK; g.stroke();
      g.save(); g.setLineDash([34, 34]); g.lineDashOffset = -clock * 30; g.lineWidth = 18; g.beginPath(); g.ellipse(o.x + wob, o.y, Math.max(1, rx - 14), Math.max(1, ry - 11), 0, 0, 7); g.stroke(); g.restore();
      g.beginPath(); g.ellipse(o.x + wob, o.y, Math.max(1, rx - 28), Math.max(1, ry - 20), 0, 0, 7); g.fillStyle = '#ffdf9a'; g.fill(); g.lineWidth = 5; g.stroke();
      if (rx > 190) { g.save(); g.globalAlpha = 0.16; g.translate(o.x, o.y); g.scale(1, 0.62); text(g, 'KK', 0, 0, rx * 0.8); g.restore(); }
      for (const y of (mem.tyres ?? []).filter((y) => clock - y.at < 0.9)) { const z = iso(y.x, y.y), k = (clock - y.at) / 0.9; g.globalAlpha = 0.35; g.fillStyle = C.tomato; g.beginPath(); g.ellipse(z.x, z.y, 110 * sc, 68 * sc, 0, 0, 7); g.fill(); g.globalAlpha = 1; pen(g, 20).O(z.x, z.y - (1 - k) * 900, 36, null, 24, 26); }
      if (F) {
        const st = q.size * 2 * sc * 1.55;
        const B = F.b.filter((b) => b[4]).sort((a, b) => a[2] - b[2]);
        for (const b of B) { const z = iso(b[1], b[2]); g.globalAlpha = 0.28; g.fillStyle = INK; g.beginPath(); g.ellipse(z.x, z.y, q.size * sc, q.size * sc * 0.6, 0, 0, 7); g.fill(); g.globalAlpha = 1; const m = Math.hypot(b[5], b[6]); if (m > 0.1) { const p = M.p(b[0]), n = 4 + Math.round(m * 6); for (let i = 1; i <= n; i++) { const e = iso(b[1] + (b[5] / m) * (30 + i * 26), b[2] + (b[6] / m) * (30 + i * 26)); g.beginPath(); g.arc(e.x, e.y, 5 + (i === n ? 9 : i * 0.5), 0, 7); g.fillStyle = p?.color || '#fff'; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); } } }
        for (const b of B) { const p = M.p(b[0]); if (!p) continue; const z = iso(b[1], b[2]); bot(g, p, z.x, z.y + 8, st, { t: clock, seed: b[0].length + (+b[0].slice(1)), parts: q.parts[b[0]], flip: b[1] > 0, swing: Math.sin(clock * 14) * 0.25 }); }
        for (const b of B) { const p = M.p(b[0]); if (!p) continue; const z = iso(b[1], b[2]); name(p, z.x, z.y + 30, 150, 20, lighten(p.color, 0.55)); if (b[3]) text(g, b[3] + '%', z.x, z.y + 54, 22, { fill: b[3] > 100 ? '#ff6a4d' : b[3] > 50 ? C.yellow : '#fff', stroke: 7 }); }
      }
      drawBehind(false); chip(); badge(q.left + ' LEFT', W - 110, 64, CREAM, 28);
      (mem.feed ?? []).filter((l) => clock - l.at < 4.5).slice(-4).forEach((l, i) => text(g, l.a ? `${l.a} wrecked ${l.b}` : `${l.b} fell off`, 30, 128 + i * 38, 26, { align: 'left', fill: i || !l.a ? CREAM : C.yellow, stroke: 9, max: W * 0.4 }));
      const c = q.t0 - M.T; if (c > 0) text(g, Math.ceil(c), W / 2, 330, 260 * (0.8 + (c % 1) * 0.4), { fill: C.yellow, stroke: 40 }); else if (c > -0.8) text(g, 'SCRAP!', W / 2, 330, 200, { fill: C.tomato, stroke: 40, strokec: CREAM });
      if (Math.ceil(c) !== mem.cd && c > -1) { mem.cd = Math.ceil(c); c > 0 ? sfx.drum(true) : sfx.fanfare(); }
      if (mem.champ && M.p(mem.champ)) { const k = back((clock - mem.champAt) / 0.4); fx.confetti(W, 3); text(g, M.p(mem.champ).name.toUpperCase(), W / 2, 230, 130 * k, { fill: C.yellow, stroke: 30, drop: 12, max: W - 200 }); text(g, 'LAST BOT STANDING', W / 2, 340, 50 * k, { fill: CREAM, stroke: 15 }); }
    },
    podium(s) {
      const k = clock - phaseAt; sunburst(g, W, H, C.cobalt, clock * 2); yard(g, W, H, clock, 80); if (k < 14) fx.confetti(W, 1); const L = P().slice().sort((a, b) => b.score - a.score), top = L.slice(0, 3); if (!L.length) return;
      title(L[0].name.toUpperCase() + ' RULES THE YARD!', 84, 66, C.yellow); const narrow = W < 1250, cx = narrow ? W / 2 : W * 0.38;
      [[0, 0, 210, C.yellow], [1, -270, 140, '#dfe8ee'], [2, 270, 95, '#dba27b']].forEach(([i, dx, h, f]) => { const p = top[i]; if (!p) return; const d = k - 0.3 - (2 - i) * 0.45, u = back(d / 0.4); if (d < 0) return; const by = narrow ? 690 : 780; pen(g, 7).R(cx + dx - 125, by - h, 250, h + 200, 12, f); text(g, i + 1, cx + dx, by - h + 50, 60); text(g, p.score, cx + dx, by - h + 100, 32); bot(g, p, cx + dx, by - h, (i ? 250 : 310) * Math.min(u, 1.06), { t: clock * (i ? 1 : 1.6), seed: i, swing: i ? 0 : Math.sin(clock * 9) * 0.4 }); });
      if (!narrow) {
        const x = W * 0.8, aw = s.last?.awards || []; aw.forEach((a, i) => { const p = M.p(a.id); if (!p || k < 1.8 + i * 0.4) return; const y = 220 + i * 128; pen(g, 5).R(x - 230, y - 54, 460, 108, 14, CREAM); head(g, p, x - 172, y, 92); text(g, a.title, x - 112, y - 18, 28, { align: 'left', max: 320 }); text(g, p.name + ', ' + a.txt, x - 112, y + 20, 22, { align: 'left', body: true, max: 320 }); });
        L.slice(3, 9).forEach((p, i) => { const xx = x - 150 + (i % 2) * 230, y = 640 + Math.floor(i / 2) * 66; head(g, p, xx - 50, y, 56); text(g, `${i + 4}. ${p.name}`, xx - 14, y - 8, 19, { align: 'left', fill: CREAM, max: 160 }); text(g, p.score, xx - 14, y + 15, 17, { align: 'left', fill: C.yellow }); });
      } else L.slice(3, 9).forEach((p, i, a) => { const xx = W / 2 + (i - (a.length - 1) / 2) * 150; head(g, p, xx, 815, 70); name(p, xx, 866, 140, 20); });
    },
  };
  function drawBehind(b) { for (const p of fx.a) if (p.behind !== undefined && !!p.behind === b) p.fn(g, p, p.l / p.d); }
  const isoScale = () => Math.min(1.36, (W - 90) / 2 / 430);
  const iso = (x, y) => ({ x: W / 2 + x * isoScale(), y: 470 + y * isoScale() * 0.62 });
  function frame() {
    const f = M.frames; if (!f.length) return null; const T = M.T - 0.11; let a = f[0], b = f[f.length - 1];
    for (let i = 0; i + 1 < f.length; i++) if (f[i].now <= T && f[i + 1].now >= T) { a = f[i]; b = f[i + 1]; break; }
    const k = clamp((T - a.now) / Math.max(0.001, b.now - a.now), 0, 1);
    return { R: lerp(a.R, b.R, k), b: b.b.map((q, i) => { const o = a.b[i]; const far = Math.hypot(q[1] - o[1], q[2] - o[2]) > 260; return [q[0], far ? q[1] : lerp(o[1], q[1], k), far ? q[2] : lerp(o[2], q[2], k), ...q.slice(3)]; }) };
  }
  const pos = (id) => { const F = frame(), b = F?.b.find((q) => q[0] === id); return b && iso(b[1], b[2]); };
  function wrap(str, x, y, max, sz, fill) {
    g.font = `700 ${sz}px Lexend`; const lines = ['']; for (const w of str.split(' ')) { const n = (lines.at(-1) + ' ' + w).trim(); if (g.measureText(n).width > max) lines.push(w); else lines[lines.length - 1] = n; }
    lines.forEach((l, i) => text(g, l, x, y + (i - (lines.length - 1) / 2) * sz * 1.25, sz, { body: true, weight: 700, fill, stroke: sz * 0.26 }));
  }

  function loop(now) {
    if (!alive) return; requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
    if (!cv.width) return; const k = cv.height / H; W = cv.width / k; let z = 1; if (W < 1000) { z = W / 1000; W = 1000; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = INK; g.fillRect(0, 0, cv.width, cv.height); g.setTransform(k * z, 0, 0, k * z, 0, (cv.height - H * k * z) / 2);
    const s = M.s; if (!s) { sunburst(g, W, H, C.yellow, clock); return; }
    g.save(); fx.before(g); const key = s.phase === 'play' ? s.gameId : s.phase; if (scene[key] && (s.phase !== 'play' || s.g)) scene[key](s, s.g); fx.draw(g, W, H, dt); g.restore();
    if (s.paused) { g.fillStyle = 'rgba(28,20,16,.7)'; g.fillRect(0, 0, W, H); text(g, 'PAUSED', W / 2, H / 2, 120, { fill: C.yellow }); }
  }
  requestAnimationFrame(loop); setTimeout(() => { if ((M.s?.phase ?? 'lobby') === 'lobby') say('lobby'); }, 300);
  return { M, fx, say, on: (f) => listeners.push(f), canvas: cv, destroy() { alive = false; ro.disconnect(); cv.remove(); } };
}

/* ---------- props ---------- */
export function bombArt(g, x, y, s, t, age = 0) {
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100); const { O, R, S } = pen(g, 6); const hot = clamp(age / 18, 0, 1);
  O(0, 10, 44, `rgb(${40 + hot * 190},${34 + hot * 20},${40})`); g.save(); g.rotate(0.5); R(-13, -46, 26, 18, 4, C.steel); g.restore(); S('M22 -34 Q34 -58 52 -50', null, 6);
  g.translate(54, -50); g.rotate(t * 20); g.fillStyle = C.yellow; g.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 9 : 22 + Math.sin(t * 40) * 6; g.lineTo(Math.cos((i / 16) * 6.283) * r, Math.sin((i / 16) * 6.283) * r); } g.fill(); g.restore();
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100); pen(g, 6).O(-15, -4, 9, '#fff', 0); g.restore();
}
function crate(g, x, y, s, f) { const { R, L } = pen(g, 6), h = s / 2; R(x - h, y - h, s, s, 8, f); const d = lighten(f, -0.18); R(x - h + s * 0.1, y - h + s * 0.1, s * 0.8, s * 0.8, 3, d, 4); L([x - h + s * 0.12, y + h - s * 0.12, x + h - s * 0.12, y - h + s * 0.12], INK, s * 0.15); L([x - h + s * 0.12, y + h - s * 0.12, x + h - s * 0.12, y - h + s * 0.12], f, s * 0.1); for (const a of [-1, 1]) for (const b of [-1, 1]) pen(g).O(x + a * h * 0.86, y + b * h * 0.86, s * 0.022, INK, 0); }
function drum(g) { const { R, O, L } = pen(g, 8); g.beginPath(); O(0, 80, 150, C.tomato, 8, 56); R(-150, -40, 300, 120, 0, C.tomato, 0); L([-150, -40, -150, 80], INK, 8); L([150, -40, 150, 80], INK, 8); for (let i = 0; i < 6; i++) L([-140 + i * 48, -18 + Math.sin((i / 5) * Math.PI) * 32, -116 + i * 46, 78 + Math.sin((i / 5) * Math.PI) * 48], C.yellow, 8); O(0, -40, 150, CREAM, 8, 56); }
export function rustBlob(g, r, t) { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, d = r * (1 + Math.sin(a * 5) * 0.05 + Math.sin(a * 9 + 1) * 0.04); g.lineTo(Math.cos(a) * d, Math.sin(a) * d * 0.9); } g.closePath(); g.fillStyle = '#a8552b'; g.fill(); g.lineWidth = 9; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); const q = rng(4); for (let i = 0; i < 34; i++) { const a = q() * 6.28, d = Math.sqrt(q()) * r * 0.86; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d * 0.88, q.range(4, 20), 0, 7); g.fillStyle = q.pick(['#c9713c', '#7c3a1c', '#d98a4e']); g.fill(); } }
function sprayCan(g, x, y) { g.save(); g.translate(x, y); g.rotate(-0.3); const { R } = pen(g, 6); R(-26, -20, 52, 96, 10, C.tomato); R(-18, -38, 36, 20, 5, C.steel); R(-8, -54, 16, 18, 4, CREAM); R(-26, 10, 52, 28, 0, CREAM); g.restore(); }

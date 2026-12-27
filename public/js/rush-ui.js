import { createRush, player, seedFor, today, dayNumber, W, DT, RANGE } from '/shared/rush.js';
import { lerp, clamp, randomFace } from '/shared/util.js';
import { head, item, text, hazard, bolt, sunburst, pen, C, INK, CREAM, canvas } from './art.js';
import { FX } from './fx.js';
import { sfx, buzz, unlock, song, isMuted, setMuted } from './audio.js';
import * as me from './me.js';

const ZONES = [[0, 'THE YARD', '#ffc800', '#ffdb57'], [150, 'ROOFTOPS', '#ff8a1f', '#ffa24d'], [320, 'OPEN SKY', '#4cc3ff', '#7fd5ff'], [560, 'CLOUD NINE', '#ff7ab8', '#ff9ccb'], [820, 'ORBIT', '#2946f0', '#4a63f5'], [1200, 'JUNK SPACE', '#241a4d', '#372a6b']];
const JUNK = ['toaster', 'duck', 'vinyl', 'cone', 'kettle', 'disco', 'skates', 'boombox', 'gnome', 'telly', 'plunger', 'lavalamp'];
/** online=false plays without a leaderboard (used by the shareable demo). */
export function mountRush(root, { online = true, onExit } = {}) {
  root.classList.add('rush'); const cv = canvas(10, 10), g = cv.getContext('2d'); root.append(cv); const menu = document.createElement('div'); menu.className = 'menu'; root.append(menu);
  const fx = new FX(); let H = 800, k = 1, S, log, lastToggle, hold = false, mode = 'menu', acc = 0, last = performance.now(), cam = 0, clock = 0, slow = 0, ghost = null, ghostP = null, board = null, trail = [], zone = 0, alive = true, msg = '', deadAt = 0;
  const day = () => today(); let D = day(); const store = () => { try { return JSON.parse(localStorage.kk_rush || '{}'); } catch { return {}; } }, put = (o) => { try { localStorage.kk_rush = JSON.stringify({ ...store(), ...o }); } catch {} };
  const M = me.load(); if (!M.face.length) M.face = randomFace(); if (!store().pid) put({ pid: (crypto.randomUUID?.() || 'p' + Date.now() + Math.random().toString(36).slice(2)).slice(0, 36) });
  const hero = { id: 'me', name: M.name || 'You', color: '#ff4326', faceRef: { face: M.face, graf: [], v: 1 }, parts: {} }, spook = { id: 'g', name: '', color: '#b9c3cc', faceRef: { face: randomFace(), graf: [], v: 1 }, parts: {} };
  const size = () => { const h = root.clientHeight, w = root.clientWidth, d = Math.min(2, devicePixelRatio || 1), ww = Math.min(w, h * 0.68); cv.style.width = ww + 'px'; cv.style.height = h + 'px'; cv.width = ww * d; cv.height = h * d; k = cv.width / W; H = cv.height / k; }; const ro = new ResizeObserver(size); ro.observe(root); size();
  const Y = (y) => H - (y - cam);
  const fresh = () => { D = day(); S = createRush(seedFor(D)); log = []; lastToggle = 0; hold = false; cam = -120; trail = []; zone = 0; fx.a = []; acc = 0; ghostP = ghost ? player(seedFor(D), ghost.log) : null; if (ghost) spook.name = ghost.name; };
  fresh();
  const toggle = (h) => { if (h === hold || mode !== 'run') return; hold = h; log.push(S.tick - lastToggle); lastToggle = S.tick; };
  const start = () => { unlock(); fresh(); mode = 'run'; menu.hidden = true; song('play'); sfx.whoosh(); };

  const down = (e) => { if (mode !== 'run' || e.target.closest?.('button')) return; e.preventDefault(); toggle(true); }, up = () => toggle(false);
  root.addEventListener('pointerdown', down); addEventListener('pointerup', up); addEventListener('pointercancel', up); root.oncontextmenu = (e) => e.preventDefault();
  const kd = (e) => { if (e.code !== 'Space' && e.code !== 'ArrowUp') return; if (mode === 'run') { e.preventDefault(); if (!e.repeat) toggle(true); } else if (!e.repeat && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'BUTTON' && performance.now() - deadAt > 500) { e.preventDefault(); start(); } }, ku = (e) => { if (e.code === 'Space' || e.code === 'ArrowUp') up(); }; addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', up);

  const api = async (path, body) => { const r = await fetch(path, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };
  const take = (b) => { board = b; if (b.ghost && b.day === day()) { ghost = b.ghost; } if (mode !== 'run') show(); };
  if (online) api('/api/rush?pid=' + store().pid).then(take).catch(() => {});

  function show() {
    const s = store(), best = s.day === D ? s.best || 0 : 0, over = mode === 'over'; menu.hidden = false; menu.innerHTML = ''; const box = document.createElement('div'); box.className = 'box';
    const add = (tag, cls, t, to = box) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = t; to.append(e); return e; }, b = (t, cls, fn) => { const x = add('button', 'btn ' + cls, t); x.onclick = () => { unlock(); sfx.tap(); buzz(12); fn(x); }; return x; };
    if (over) { add('h1', 'big', S.score); add('p', '', msg); } else { add('h1', '', 'MAGNET RUSH').style.fontSize = '38px'; add('p', '', 'Hold to grab a magnet and swing. Let go to fly. Do not get crushed.'); }
    const streak = s.streak > 1 ? ` · ${s.streak} day streak` : ''; add('p', '', `Yard #${dayNumber(D)} · best today ${best}${streak}`).style.fontWeight = '700';
    const go = b(over ? 'AGAIN!' : 'PLAY', 't xl', start); if (over) { go.disabled = true; setTimeout(() => { go.disabled = false; }, 350); }
    if (board?.top?.length) { const ol = add('ol', '', ''); board.top.forEach((x, i) => { const li = add('li', x.me ? 'me' : '', '', ol); add('span', '', `${i + 1}. ${x.name}`, li); add('b', '', x.score, li); }); if (board.rank > 5) { const li = add('li', 'me', '', ol); add('span', '', `${board.rank}. You`, li); add('b', '', `of ${board.of}`, li); } }
    if (over && online && !M.name) { const f = document.createElement('input'); f.className = 'field'; f.style.fontSize = '18px'; f.maxLength = 12; f.placeholder = 'Name for the board'; f.setAttribute('aria-label', 'Your name'); f.onchange = () => { M.name = f.value.trim(); if (M.name) { me.save({ name: M.name }); hero.name = M.name; submit(); } }; box.append(f); }
    if (over) b('SHARE', 'y sm', share); if (onExit) b('MORE GAMES', 'w sm', onExit); b(isMuted() ? 'SOUND OFF' : 'SOUND ON', 'w sm', (x) => { setMuted(!isMuted()); x.textContent = isMuted() ? 'SOUND OFF' : 'SOUND ON'; }); menu.append(box);
  }
  async function share(b) {
    const s = store(), h = Math.floor((S.top - 40) / 10), rows = Math.min(8, 1 + Math.floor(h / 120)), t = `KKSCRAP Magnet Rush #${dayNumber(D)}\n${'🧲'.repeat(rows)}💥\n${s.day === D ? s.best : S.score} points · best combo x${S.best}${s.streak > 1 ? ` · 🔥${s.streak}` : ''}\n${online ? location.origin + '/rush' : ''}`.trim();
    try { if (online && navigator.share) return await navigator.share({ text: t }); await navigator.clipboard.writeText(t); b.textContent = 'COPIED!'; } catch (e) { if (e.name !== 'AbortError') b.textContent = 'COULD NOT SHARE'; }
  }
  let sentLog = null; const submit = () => { if (online && sentLog) api('/api/rush', { day: sentLog.day, log: sentLog.log, pid: store().pid, name: M.name || 'Mystery' }).then(take).catch(() => {}); };
  function die() {
    mode = 'over'; deadAt = performance.now(); song(null); sfx.slam(); setTimeout(() => sfx.bad(), 200); buzz([200, 60, 300]); fx.shake(40); fx.burst(S.x, Y(S.y), 50, [C.tomato, C.yellow, C.steel, INK], { v: 700, up: 300 });
    const s = store(), old = s.day === D ? s.best || 0 : 0, y = today(Date.now() - 864e5), streak = s.day === D ? s.streak || 1 : s.day === y ? (s.streak || 0) + 1 : 1; const nb = S.score > old; put({ day: D, best: Math.max(old, S.score), streak, ever: Math.max(s.ever || 0, S.score) }); me.save({ scrap: me.load().scrap + Math.floor(S.bolts / 2) });
    msg = nb && old ? `New best today! Up ${S.score - old}.` : nb ? 'First run on the board.' : old - S.score < 60 ? `So close. ${old - S.score} off your best.` : `Best combo x${S.best}, ${S.bolts} bolts.`;
    if (nb) { sentLog = { day: D, log: log.slice() }; submit(); if (S.score > 60) setTimeout(() => { sfx.fanfare(); fx.confetti(W, 40); }, 500); } setTimeout(show, 750);
  }
  function events() {
    for (const e of S.ev) switch (e.e) {
      case 'grab': sfx.click(0.5); sfx.climb(Math.min(1.2, e.combo * 0.09)); buzz(14); if (e.combo > 2) fx.say('x' + e.combo, S.node.x, Y(S.node.y) - 30, 24 + Math.min(18, e.combo), C.yellow, 0.7); break;
      case 'fling': sfx.whoosh(); buzz(10); break; case 'perfect': sfx.whoosh(); sfx.pop(); buzz(22); fx.ring(S.x, Y(S.y), 60, CREAM); if (e.combo % 4 === 1) fx.say(['YEET!', 'CLEAN!', 'WHEEE!', 'NICE!'][Math.floor(Math.random() * 4)], S.x, Y(S.y) - 34, 26, CREAM, 0.7); break;
      case 'bolt': sfx.climb(0.8 + Math.min(1, S.combo * 0.06)); buzz(6); fx.burst(e.x, Y(e.y), 4, [C.yellow], { v: 160, s: 7, d: 0.4 }); break; case 'zap': sfx.good(); buzz([20, 20, 60]); fx.flash(0.35); fx.say('CRUSHER KNOCKED BACK!', W / 2, H * 0.45, 25, C.mint, 1.3); break;
      case 'saw': sfx.bad(); sfx.hit(1); buzz(160); fx.shake(26); fx.burst(e.x, Y(e.y), 18, [CREAM, C.yellow], { v: 420 }); slow = 0.12; break; case 'wall': sfx.hit(0.15); buzz(8); break; case 'dead': die(); break;
    } S.ev.length = 0;
  }
  function draw(dt) {
    const target = S.y - H * 0.42; cam += (Math.max(-120, target) - cam) * Math.min(1, dt * (target > cam ? 7 : 4)); const m = Math.max(0, (S.top - 40) / 10); let z = 0; ZONES.forEach((q, i) => { if (m >= q[0]) z = i; }); if (z !== zone) { zone = z; if (mode === 'run') { sfx.sting(); fx.say(ZONES[z][1], W / 2, H * 0.3, 40, CREAM, 1.8); } }
    g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = ZONES[zone][2]; g.fillRect(0, 0, W, H); g.save(); fx.before(g);
    g.fillStyle = ZONES[zone][3]; const off = (cam * 0.35) % 160; for (let y = -160; y < H + 160; y += 160) { g.beginPath(); g.moveTo(0, y + off + 70); g.lineTo(W, y + off - 20); g.lineTo(W, y + off + 40); g.lineTo(0, y + off + 130); g.fill(); }
    if (zone >= 4) { g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 40; i++) g.fillRect((i * 97) % W, (((i * 211 + cam * 0.2) % H) + H) % H, 3, 3); }
    if (cam < 60) { g.fillStyle = INK; g.fillRect(0, Y(20), W, 400); hazard(g, 0, Y(20), W, 16); }
    const vis = (y, p = 60) => y > cam - p && y < cam + H + p, { O, L } = pen(g, 4);
    let tgt = null, bc = 1e9; if (!S.node) for (const n of S.nodes) { const dx = n.x - S.x, dy = n.y - S.y, d = Math.sqrt(dx * dx + dy * dy); if (d < RANGE && d - dy * 0.55 < bc) { bc = d - dy * 0.55; tgt = n; } }
    for (const b of S.boltsList) if (!b.got && vis(b.y)) bolt(g, b.x, Y(b.y) + Math.sin(clock * 4 + b.x) * 3, 9, clock * 2);
    for (const c of S.cells) if (!c.got && vis(c.y)) { const y = Y(c.y) + Math.sin(clock * 5) * 5; pen(g, 4).R(c.x - 13, y - 19, 26, 40, 5, C.mint); pen(g, 4).R(c.x - 6, y - 26, 12, 8, 2, C.steel); pen(g).P([c.x + 3, y - 12, c.x - 7, y + 3, c.x, y + 3, c.x - 3, y + 14, c.x + 7, y - 2, c.x, y - 2], C.yellow, 2); }
    for (const w of S.saws) if (vis(w.y)) { g.save(); g.translate(w.x, Y(w.y)); g.rotate(clock * 9); g.beginPath(); for (let i = 0; i < 20; i++) { const r = i % 2 ? 25 : 18, a = (i / 20) * 6.2832; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = '#eef3f6'; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); O(0, 0, 6, C.tomato, 3); g.restore(); }
    for (const n of S.nodes) if (vis(n.y)) { const y = Y(n.y), on = S.node === n; if (n === tgt && mode === 'run') { g.save(); g.setLineDash([7, 8]); g.lineDashOffset = -clock * 40; g.lineWidth = 3; g.strokeStyle = CREAM; g.beginPath(); g.moveTo(S.x, Y(S.y)); g.lineTo(n.x, y); g.stroke(); g.beginPath(); g.arc(n.x, y, 27 + Math.sin(clock * 9) * 3, 0, 7); g.stroke(); g.restore(); } magnet(g, n.x, y, on ? 1.2 : n.i <= S.last ? 0.8 : 1, n.i <= S.last && !on); }
    if (ghostP && !ghostP.s.dead && mode === 'run') { const q = ghostP.s; g.globalAlpha = 0.45; if (q.node) L([q.x, Y(q.y), q.node.x, Y(q.node.y)], '#fff', 3); head(g, spook, q.x, Y(q.y), 40); g.globalAlpha = 0.8; text(g, spook.name, q.x, Y(q.y) - 32, 13, { fill: CREAM, stroke: 4 }); g.globalAlpha = 1; }
    trail.forEach((p, i) => { const a = i / trail.length; g.globalAlpha = a * 0.55; g.fillStyle = S.combo > 5 ? C.tomato : CREAM; g.beginPath(); g.arc(p[0], Y(p[1]), 3 + a * 13, 0, 7); g.fill(); }); g.globalAlpha = 1;
    if (S.node) { const n = S.node, y0 = Y(S.y), y1 = Y(n.y), pts = []; for (let i = 0; i <= 8; i++) { const f = i / 8, w = Math.sin(f * Math.PI) * 9; pts.push(lerp(S.x, n.x, f) + (Math.random() - 0.5) * w, lerp(y0, y1, f) + (Math.random() - 0.5) * w); } L(pts, INK, 9); L(pts, C.sky, 4); }
    if (mode !== 'over') { // you, slowly turning into a ball of junk
      const x = S.x, y = Y(S.y), rot = S.go ? S.tick * 0.05 * S.spin : 0, n = Math.min(JUNK.length, Math.floor(S.bolts / 7)); for (let i = 0; i < n; i++) { const a = (i / Math.max(5, n)) * 6.283 + rot; item(g, JUNK[i], x + Math.cos(a) * 25, y + Math.sin(a) * 25, 27, a); } head(g, hero, x, y, 50, clamp(S.vx / 1400, -0.4, 0.4)); if (S.stun) text(g, '@_@', x, y - 40, 20, { fill: CREAM, stroke: 6 });
    }
    if (S.go) { const cy = Y(S.crush); if (cy < H + 60) { g.fillStyle = INK; g.fillRect(0, cy + 10, W, H); hazard(g, 0, cy + 10, W, 26, clock * 3); g.fillStyle = C.steel; g.strokeStyle = INK; g.lineWidth = 4; for (let i = 0; i < 11; i++) { const x = (i * W) / 10 - 20; g.beginPath(); g.moveTo(x, cy + 12); g.lineTo(x + 20, cy - 14 - Math.sin(clock * 20 + i) * 4); g.lineTo(x + 40, cy + 12); g.fill(); g.stroke(); } } const gap = S.y - S.crush; if (gap < 210 && mode === 'run') { g.globalAlpha = clamp((210 - gap) / 210, 0, 0.5); g.fillStyle = C.tomato; g.fillRect(0, H - 90, W, 90); g.globalAlpha = 1; } else if (cy > H && mode === 'run') text(g, 'CRUSHER ' + Math.round(gap / 10) + 'm', W / 2, H - 22, 18, { fill: CREAM, stroke: 6 }); }
    fx.draw(g, W, H, dt); g.restore();
    if (mode === 'run') { text(g, S.score, W / 2, 46, 52, { fill: CREAM, stroke: 14, drop: 5 }); const s = store(), best = s.day === D ? s.best || 0 : 0; if (best) text(g, S.score > best ? 'NEW BEST!' : 'BEST ' + best, W / 2, 86, 17, { fill: S.score > best ? C.mint : CREAM, stroke: 6 }); if (S.combo > 1) text(g, 'x' + S.combo, W - 44, 46, 32, { fill: C.yellow, stroke: 9, rot: 0.1 }); if (!S.go) { text(g, 'HOLD ANYWHERE', W / 2, H * 0.62, 34, { fill: CREAM, stroke: 11 }); text(g, 'let go to fly', W / 2, H * 0.62 + 38, 22, { fill: CREAM, stroke: 8 }); } }
  }
  function loop(now) {
    if (!alive) return; requestAnimationFrame(loop); let dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt; if (slow > 0) { slow -= dt; dt *= 0.25; }
    if (mode === 'run') { acc += dt; while (acc >= DT && mode === 'run') { acc -= DT; S.step(hold); if (S.go && ghostP) ghostP.step(); if (S.tick % 2 === 0) { trail.push([S.x, S.y]); if (trail.length > 16) trail.shift(); } if (S.ev.length) events(); } } if (cv.width) draw(dt);
  }
  requestAnimationFrame(loop); show();
  return { get S() { return S; }, start, destroy() { alive = false; song(null); ro.disconnect(); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', up); root.removeEventListener('pointerdown', down); root.innerHTML = ''; } };
}
function magnet(g, x, y, z, used) {
  g.save(); g.translate(x, y); g.scale(z, z); g.lineCap = 'butt'; for (const [w, c] of [[17, INK], [10, used ? '#8b8078' : C.tomato]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(-10, 12); g.lineTo(-10, -2); g.arc(0, -2, 10, Math.PI, 0); g.lineTo(10, 12); g.stroke(); } g.fillStyle = INK; g.fillRect(-18.5, 8, 17, 11); g.fillRect(1.5, 8, 17, 11); g.fillStyle = CREAM; g.fillRect(-15, 9, 10, 7); g.fillRect(5, 9, 10, 7); g.restore();
}
/** Poster still for the front page. */
export function rushStill(cv) { const g = cv.getContext('2d'); sunburst(g, cv.width, cv.height, C.sky, 0); const p = { color: C.tomato, faceRef: { face: randomFace(), graf: [], v: 1 } }; magnet(g, cv.width * 0.62, 120, 3); pen(g, 14).L([cv.width * 0.34, 330, cv.width * 0.62, 150], INK, 20); pen(g).L([cv.width * 0.34, 330, cv.width * 0.62, 150], '#fff', 8); head(g, p, cv.width * 0.34, 330, 170, -0.2); for (let i = 0; i < 6; i++) bolt(g, cv.width * (0.72 + 0.03 * i), 420 - i * 48, 17, i); hazard(g, 0, cv.height - 60, cv.width, 60); }

// The phone. One view per job, one thumb per view.
import { PARTS, TIERS, STAT_NAMES, pips, plural } from '/shared/parts.js';
import { GAMES } from '/shared/games/index.js';
import { potAt } from '/shared/games/crush.js';
import { clamp, randomFace } from '/shared/util.js';
import { head, headSprite, bot, item, strokes, canvas, text, sunburst, raccoon, C, INK, CREAM, pen } from './art.js';
import { bombArt } from './stage.js';
import { drawBox } from './draw.js';
import { Model } from './model.js';
import { sfx, buzz, unlock, isMuted, setMuted } from './audio.js';
import * as me from './me.js';

const el = (tag, cls = '', txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const btn = (txt, cls, fn) => { const b = el('button', 'btn ' + cls, txt); b.type = 'button'; b.onclick = () => { sfx.tap(); buzz(12); fn(b); }; return b; };
const ORD = ['1ST', '2ND', '3RD']; export const ord = (i) => ORD[i] || i + 1 + 'TH';
const HEAD = (p) => { const c = canvas(150, 135); c.getContext('2d').drawImage(headSprite(p), 0, 0, 150, 135); return c; };

export function mountPad(root, link, { solo = false, canShare = true, onLeave } = {}) {
  root.classList.add('pad'); root.innerHTML = '';
  const M = new Model(), top = el('div', 'top'), body = el('div', 'body'); root.append(top, body);
  const done = new Set(); // nights already added to this phone's tally
  let cur = null, key = '', alive = true, topKey = '';
  const send = (m) => link.send(m);
  const kick = (c = 'kick') => { root.classList.remove('kick', 'bad'); void root.offsetWidth; root.classList.add(c); };
  const mine = () => M.p(M.v?.me);
  const loop = []; (function tick() { if (!alive) return; requestAnimationFrame(tick); for (const f of loop) f(); })();

  /* Space (or Enter) works every big button, for laptops and switch devices. */
  let main = null; const kd = (e) => { if (!main || e.repeat || !['Space', 'Enter'].includes(e.code) || /INPUT|BUTTON/.test(document.activeElement?.tagName) && !document.activeElement.classList.contains('plunger')) return; e.preventDefault(); main.down(e); }; const ku = (e) => { if (main && ['Space', 'Enter'].includes(e.code)) main.up?.(e); };
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  const plunger = (label, cls, down, up) => {
    const b = el('button', 'plunger ' + cls, label); b.type = 'button'; let on = false;
    const D = (e) => { if (on) return; on = true; b.classList.add('down'); unlock(); down(e); }, U = (e) => { if (!on) return; on = false; b.classList.remove('down'); up?.(e); };
    b.onpointerdown = (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} D(e); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = U; b.oncontextmenu = (e) => e.preventDefault(); main = { down: D, up: U }; b.release = () => { on = false; b.classList.remove('down'); }; return b;
  };

  /** Your own bot, dancing, for screens with nothing to press. */
  const dancer = (mood = 1) => { const cv = canvas(440, 440), g = cv.getContext('2d'); cv.style.cssText = 'width:min(60cqw,34cqh);height:auto'; body.append(cv); loop.push(() => { const p = mine(); g.clearRect(0, 0, 440, 440); if (p) bot(g, p, 210, 420, 330, { t: (performance.now() / 1000) * mood }); }); };
  const V = {
    lobby() {
      const cv = canvas(520, 520), g = cv.getContext('2d'); cv.style.cssText = 'width:min(62cqw,38cqh);height:auto';
      body.append(cv); const h = el('div', 'shout', "YOU'RE IN!"), n = el('div', 'note'), box = el('div', 'stack'); body.append(h, n, box);
      loop.push(() => { const q = mine(); g.clearRect(0, 0, 520, 520); if (q) bot(g, q, 260, 480, 390, { t: performance.now() / 1000 }); });
      return (v) => { box.innerHTML = ''; if (v.host) { n.textContent = v.n > 1 ? `${v.n} players in. Hit it when everyone is here.` : 'Start now and robots will fill the empty seats.'; box.append(btn('START THE GAME', 't xl', () => send({ cmd: 'start' }))); } else n.textContent = 'Watch the big screen. The first player starts the game.'; box.append(btn('REDRAW MY FACE', 'w sm', () => redraw())); };
    },
    wait(v) { dancer(); body.append(el('div', 'shout', v.big)); if (v.small) body.append(el('div', 'note', v.small)); if (v.k === 'aw' || v.k === 'vandal') buzz([30, 40, 30]); },
    intro(v) {
      const G = GAMES[v.id]; if (!G) return; buzz(30); body.append(el('div', 'shout', G.name), el('div', 'note', G.how)); if (v.skip) body.append(btn('SKIP', 'w sm', () => send({ cmd: 'skip' })));
    },
    hold(v0) {
      let v = v0, holding = false; const num = el('div', 'shout', ''), b = plunger('HOLD', '', () => { if (v.stage === 'ready') { holding = true; send({ hold: true }); buzz(25); sfx.tap(); kick(); } }, () => { if (holding) { holding = false; send({ hold: false }); buzz(50); } }), n = el('div', 'note'); body.append(num, b, n); let nb = 0;
      loop.push(() => {
        const e = M.T - v.start, inn = v.s === 'in';
        if (v.stage === 'press' && inn && holding) { num.textContent = potAt(e); num.style.transform = `scale(${1 + Math.min(0.5, e / 16)}) rotate(${(Math.random() - 0.5) * e}deg)`; if (performance.now() > nb) { buzz(8 + e * 3); nb = performance.now() + Math.max(70, 380 - e * 34); } }
      });
      return (x) => {
        const old = v; v = x; const inn = x.s === 'in'; b.classList.toggle('dead', x.stage !== 'ready' && !inn);
        if (x.stage === 'ready') { num.textContent = 'TOTAL ' + x.total; b.textContent = inn ? 'KEEP HOLDING' : 'HOLD'; n.textContent = inn ? 'Good. Do not let go yet.' : 'Press and hold to get in.'; b.style.fontSize = inn ? '30px' : ''; } else if (x.stage === 'press') { b.textContent = inn ? 'LET GO?' : x.s === 'banked' ? 'SAFE' : 'MISSED IT'; n.textContent = inn ? 'Every second is worth more than the last.' : x.s === 'banked' ? 'Now watch the greedy ones.' : 'Be ready for the next one.'; if (x.s === 'banked' && old.s !== 'banked') { num.textContent = '+' + x.got; num.style.transform = ''; sfx.bank(); kick(); } }
        if (x.stage === 'slam') { holding = false; b.release(); num.style.transform = ''; if (x.s === 'flat' && old.stage !== 'slam') { buzz([200, 60, 300]); kick('bad'); num.textContent = 'SPLAT!'; b.textContent = '0'; n.textContent = 'Too greedy. You get nothing.'; } }
      };
    },
    bomb() {
      const cv = canvas(360, 300), g = cv.getContext('2d'); cv.style.cssText = 'height:min(30cqh,240px);width:auto'; const h = el('div', 'shout'), grid = el('div', 'heads'); body.append(h, cv, grid); let v = null, had = null, nb = 0, got = 0, sig = '';
      loop.push(() => { g.clearRect(0, 0, 360, 300); if (!v) return; const t = performance.now() / 1000; if (v.have) { const a = M.T - v.born; bombArt(g, 172 + Math.random() * a * 0.5, 158 + Math.random() * a * 0.5, 190 + Math.sin(t * (8 + a * 2)) * (6 + a), t, a); if (performance.now() > nb) { buzz(18 + a * 2); sfx.tick(); nb = performance.now() + Math.max(90, 620 - a * 34); } } else v.at.forEach((id, i) => { const p = M.p(id); if (p) head(g, p, 180 + (i - (v.at.length - 1) / 2) * 110, 150, v.at.length > 1 ? 100 : 200, Math.sin(t * 20) * 0.06); }); });
      return (x) => {
        v = x; if (x.have && !had) { buzz([90, 40, 90]); sfx.bad(); kick('bad'); got = performance.now(); } if (!x.have && had && x.stage === 'live') { buzz(20); sfx.whoosh(); } had = x.have; root.style.setProperty('--me', x.have ? 'var(--tomato)' : mine()?.color || '');
        h.textContent = x.have ? 'THROW IT!' : x.stage === 'smoke' ? 'BANG.' : 'SAFE. FOR NOW.'; const s = x.have + x.who.join(); if (s === sig) return; sig = s; grid.innerHTML = '';
        if (x.have) { grid.style.setProperty('--w', x.who.length > 9 ? '74px' : '96px'); for (const id of x.who) { const p = M.p(id); if (!p) continue; const b = el('button', 'tile'); b.style.setProperty('--c', p.color); b.append(HEAD(p), el('span', '', p.name)); b.onpointerdown = () => setTimeout(() => send({ to: id }), Math.max(0, 380 - (performance.now() - got))); b.onclick = (e) => { if (!e.detail) send({ to: id }); }; grid.append(b); } } else grid.append(el('div', 'note', x.at.length ? 'They have it. It could come to you any second.' : 'Get ready for the next one.'));
      };
    },
    dibs(v0) {
      const h = el('div', 'shout', 'PICK ONE'), grid = el('div', 'crates'), n = el('div', 'note', 'Keep it secret!'); body.append(h, grid, n);
      const B = v0.crates.map((c, i) => { const b = el('button', 'crate', c); b.append(el('small', '', String.fromCharCode(65 + i))); b.onclick = () => { if (v.stage !== 'pick') return; send({ c: i }); buzz(30); sfx.tap(); }; grid.append(b); return b; }); let v = v0;
      return (x) => { const o = v; v = x; B.forEach((b, i) => b.classList.toggle('on', x.mine === i)); grid.classList.toggle('set', x.mine !== undefined); if (x.stage === 'pick' && x.mine !== undefined) n.textContent = 'Locked in. You can still change your mind.'; if (x.stage === 'show') { const show = () => { h.textContent = x.mine === undefined ? 'TOO SLOW' : x.alone ? 'ALL YOURS! +' + x.crates[x.mine] : 'CLASH! ZERO.'; n.textContent = 'Total: ' + x.total; if (x.alone) { buzz([30, 30, 60]); sfx.good(); kick(); } else { buzz(250); sfx.bad(); kick('bad'); } }; if (o.stage !== 'show') setTimeout(() => { if (alive && h.isConnected) show(); }, 900); } };
    },
    slap() {
      const h = el('div', 'shout', '0'), b = plunger('SLAP!', 'yel', () => { send({ slap: true }); buzz(35); sfx.tap(); }), n = el('div', 'note', 'Only when the same junk comes up twice in a row.'); body.append(h, b, n); let last = '';
      return (x) => { h.textContent = x.score; const s = JSON.stringify(x.last); if (x.last && s !== last) { last = s; n.textContent = x.last.ok ? x.last.txt + (x.last.txt === '+3' ? '  FASTEST HANDS!' : '  Got it!') : '-2  That was not a pair.'; if (x.last.ok) { buzz([20, 20, 50]); sfx.good(); kick(); } else { buzz(260); sfx.bad(); kick('bad'); } } };
    },
    count(v0) {
      let v = v0, val = 15, sent = false, touched = false; const h = el('div', 'shout'), row = el('div', 'dialrow'), num = el('div', 'num', val), sl = el('input'), lock = btn('LOCK IT IN', 't xl', () => { sent = true; send({ g: val }); lock.textContent = 'LOCKED: ' + val; }), pic = canvas(300, 300); pic.style.cssText = 'width:min(46cqw,30cqh);height:auto'; item(pic.getContext('2d'), v0.target, 150, 150, 280);
      const set = (x) => { x = clamp(x, 1, 60); if (x !== val) { sfx.click(); buzz(6); } val = x; num.textContent = val; sl.value = val; touched = true; if (sent) { sent = false; lock.textContent = 'LOCK IT IN'; } };
      Object.assign(sl, { type: 'range', min: 1, max: 60, value: val, ariaLabel: 'Your guess' }); sl.oninput = () => set(+sl.value); const minus = el('button', 'btn w', '-'), plus = el('button', 'btn w', '+'); minus.ariaLabel = 'One less'; plus.ariaLabel = 'One more'; minus.onclick = () => set(val - 1); plus.onclick = () => set(val + 1); row.append(minus, num, plus); body.append(h, pic, row, sl, lock);
      loop.push(() => { if (v.stage === 'guess' && !sent && touched && v.until - M.T < 0.5) { sent = true; send({ g: val }); } });
      return (x) => { const o = v; v = x; const g = x.stage === 'guess'; row.hidden = sl.hidden = lock.hidden = !g; pic.hidden = g; h.textContent = x.stage === 'ask' ? 'COUNT THE ' + plural(x.target).toUpperCase() : x.stage === 'rain' ? 'EYES UP! COUNT!' : g ? 'HOW MANY?' : `IT WAS ${x.count}. +${x.gain}`; if (g && o.stage !== 'guess') buzz(40); if (x.stage === 'show' && o.stage !== 'show') { if (x.gain > 60) { sfx.good(); buzz([30, 30, 60]); kick(); } else { sfx.bad(); buzz(120); } } };
    },
    beat(v0) {
      let v = v0, bn = -1; const h = el('div', 'shout', 'GET READY'), b = plunger('TAP', 'yel', (e) => { send({ at: e.timeStamp || performance.now() }); sfx.drum(false); buzz(18); }), n = el('div', 'note', 'Tap with the drum. When it stops, do not.'); body.append(h, b, n);
      loop.push(() => { if (v.stage !== 'beat') return; const x = (M.T - v.start) / v.period, i = Math.floor(x); if (i !== bn && i >= 0) { bn = i; if (i < v.lead) { buzz(25); kick(); h.textContent = 'TAP WITH IT ' + (v.lead - i); } else h.textContent = 'KEEP GOING!'; } });
      return (x) => { v = x; if (x.err !== null) { h.textContent = x.err >= 999 ? 'YOU STOPPED!' : `±${x.err} MS OFF`; n.textContent = x.err < 25 ? 'You are basically a metronome.' : x.err < 60 ? 'Solid. Your foot was tapping too.' : 'Jazz. Let us call it jazz.'; b.classList.add('dead'); } };
    },
    rust(v0) {
      let v = v0, up = 0; const box = el('div', 'canvasbox'), a = canvas(500, 500), c = canvas(500, 500), g = c.getContext('2d'); box.style.width = 'min(100%, 50cqh)'; item(a.getContext('2d'), v0.item, 250, 250, 430, 0.15); box.append(a, c); const h = el('div', 'shout', 'RUB IT!'), ans = el('div', 'answers'); h.style.fontSize = '30px'; body.append(h, box, ans);
      g.fillStyle = '#a8552b'; g.fillRect(0, 0, 500, 500); for (let i = 0; i < 420; i++) { g.fillStyle = ['#c9713c', '#7c3a1c', '#d98a4e', '#94481f'][i % 4]; g.globalAlpha = 0.7; g.beginPath(); g.arc(Math.random() * 500, Math.random() * 500, Math.random() * 24 + 3, 0, 7); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round'; g.lineWidth = 46;
      let last = null; const at = (e) => { const r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 500, ((e.clientY - r.top) / r.height) * 500]; };
      c.onpointerdown = (e) => { e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch {} last = at(e); }; c.onpointerup = c.onpointercancel = () => { last = null; }; c.onpointermove = (e) => { if (!last) return; const p = at(e); g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); last = p; if (performance.now() > up) { up = performance.now() + 65; buzz(10); sfx.click(0.1); } };
      const B = v0.opts.map((id) => { const b = el('button', 'btn w', PARTS[id].name); b.onclick = () => { send({ a: id }); buzz(20); if (id !== v0.item) { b.disabled = true; sfx.bad(); kick('bad'); buzz(250); } }; ans.append(b); return b; });
      loop.push(() => { const lk = v.lock > M.T && !v.ok; ans.style.opacity = lk ? 0.35 : 1; if (!v.ok && v.stage === 'rub') h.textContent = lk ? 'NOPE! WAIT...' : 'RUB IT!'; });
      return (x) => { const o = v; v = x; if ((x.ok && !o.ok) || x.stage === 'show') { g.fillRect(0, 0, 500, 500); B.forEach((b, i) => { b.disabled = v0.opts[i] !== x.item; }); h.textContent = x.ok ? '+' + x.gain : 'TOO SLOW!'; if (x.ok && !o.ok) { sfx.good(); buzz([20, 30, 60]); kick(); } } };
    },
    draw(v0) {
      const p = v0.on && M.p(v0.on), t = el('div', 'shout', v0.title); t.style.fontSize = 'clamp(18px, 6cqw, 34px)'; let sent = false;
      const push = (fin) => { if (!d.strokes.length && !fin) return; send({ [v0.send]: d.strokes, fin }); }; const d = drawBox({ color: v0.on ? 1 : 0, max: p ? 240 : 680, under: p ? (g) => { g.fillStyle = '#fff6e2'; g.fillRect(0, 0, 600, 600); if (p.faceRef) strokes(g, p.faceRef.face, 0, 0, 600); } : null, onChange: () => { if (v0.live || sent) push(false); } });
      const row = el('div', 'row'); const go = btn('DONE', 't', () => { if (d.strokes.length) { push(true); go.textContent = 'SENT'; sent = true; } }); row.append(btn('UNDO', 'w', () => d.undo()), go); const clock = el('div', 'note'); body.append(t, d.el, row, clock); buzz([40, 40, 40]);
      loop.push(() => { const l = Math.max(0, v0.until - M.T); clock.textContent = Math.ceil(l) + (p ? ' seconds. Not much ink, make it count.' : ' seconds left'); if (l < 0.7 && !sent && d.strokes.length) { sent = true; push(true); } });
    },
    vote(v0) {
      body.append(el('div', 'shout', 'BEST FAKE?')); const g = el('div', 'arts'); const B = v0.art.map((a) => { const b = el('button', 'art'), c = canvas(300, 300); strokes(c.getContext('2d'), a.s, 0, 0, 300); b.append(c, el('b', '', a.i + 1)); b.ariaLabel = 'Drawing ' + (a.i + 1); b.onclick = () => { send({ vote: a.id }); buzz(25); sfx.pick(); }; g.append(b); return b; }); body.append(g); return (x) => B.forEach((b, i) => b.classList.toggle('on', v0.art[i].id === x.mine));
    },
    safe(v0) {
      let v = v0, ang = 0, n = 0, grab = null, heat = 0; const N = v0.of, h = el('div', 'shout'), cv = canvas(640, 640), g = cv.getContext('2d'); cv.style.cssText = 'width:min(92cqw,52cqh);height:auto;touch-action:none;cursor:grab'; const lock = btn('LOCK IT', 't xl', () => { if (v.num === null) return; send({ num: n }); }); body.append(h, cv, lock); h.style.fontSize = '30px';
      const near = () => { if (v.num === null) return 9; const d = Math.abs(n - v.num); return Math.min(d, N - d); };
      const turn = (da) => { ang += da; const m = ((Math.round((ang / (Math.PI * 2)) * N) % N) + N) % N; if (m !== n) { n = m; const q = near(); heat = q === 0 ? 1 : Math.max(heat, q < 4 ? 0.45 - q * 0.1 : 0.08); sfx.click(q === 0 ? 1 : q < 4 ? 0.4 : 0); buzz(q === 0 ? 70 : 5); if (q === 0) kick(); } };
      const A = (e) => { const r = cv.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); }; cv.onpointerdown = (e) => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {} grab = A(e); }; cv.onpointermove = (e) => { if (grab === null) return; const a = A(e); let d = a - grab; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; grab = a; turn(d); }; cv.onpointerup = cv.onpointercancel = () => { grab = null; }; cv.tabIndex = 0; cv.setAttribute('aria-label', 'Safe dial. Use left and right arrow keys.'); cv.onkeydown = (e) => { if (e.key === 'ArrowRight') turn((Math.PI * 2) / N); if (e.key === 'ArrowLeft') turn((-Math.PI * 2) / N); };
      loop.push(() => {
        const { O, L, P } = pen(g, 9), jam = v.jam > M.T; heat *= 0.93; if (near() === 0) heat = Math.max(heat, 0.85); g.clearRect(0, 0, 640, 640); const j = heat > 0.7 ? (Math.random() - 0.5) * 12 : 0; g.save(); g.translate(320 + j, 330); O(0, 0, 290, INK); O(0, 0, 268, jam ? C.tomato : near() === 0 ? C.mint : C.steel); g.save(); g.rotate(ang);
        for (let i = 0; i < N; i++) { g.save(); g.rotate((-i / N) * Math.PI * 2); L([0, -255, 0, i % 5 ? -238 : -222], INK, i % 5 ? 5 : 9); if (i % 5 === 0) text(g, i, 0, -192, 32); g.restore(); } O(0, 0, 145, CREAM); for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); L([0, -145, 0, -122], INK, 9); } g.restore(); P([-22, -300, 22, -300, 0, -252], C.tomato, 7); text(g, n, 0, 0, 120); g.restore(); lock.disabled = jam || v.num === null; h.textContent = v.n >= 3 ? 'WIDE OPEN!' : jam ? 'JAMMED!' : `NUMBER ${v.n + 1} OF 3`; });
      return (x) => { const o = v; v = x; if (x.n > o.n) { buzz([40, 30, 90]); sfx.good(); kick(); heat = 0; } if (x.jam > o.jam) { buzz(300); sfx.bad(); kick('bad'); } };
    },
    rank(v) { const w = v.place === 0; dancer(w ? 2 : 0.6); body.append(el('div', 'shout', ord(v.place)), el('div', 'note', v.label)); const s = el('div', 'shout', '+' + v.win); s.style.color = 'var(--yellow)'; body.append(s, el('div', 'note', w ? 'Golden parts are coming your way.' : v.place === v.of - 1 ? 'Last place gets the best revenge.' : 'Not bad for a pile of scrap.')); buzz(w ? [40, 40, 40, 40, 160] : 50); if (w) { sfx.fanfare(); kick(); } if (v.skip) body.append(btn('NEXT', 'w sm', () => send({ cmd: 'skip' }))); },
    parts(v0) {
      const h = el('div', 'shout', v0.place === 0 ? 'WINNER PICKS FROM 3' : 'PICK A PART'); h.style.fontSize = 'clamp(20px, 7cqw, 38px)'; const row = el('div', 'cards'); body.append(h, row); dancer(); let got = null;
      const B = v0.cards.map(([id, tier], i) => { const p = PARTS[id], b = el('button', 'card'), c = canvas(200, 200); item(c.getContext('2d'), id, 100, 100, 180); b.append(el('em', 't' + tier, TIERS[tier]), c, el('h3', '', p.name)); const o = pips(id, tier); for (const k in o) { const r = el('div', 'pip' + (o[k] < 0 ? ' neg' : '')); r.append((o[k] < 0 ? '-' : '') + STAT_NAMES[k]); for (let j = 0; j < Math.abs(o[k]); j++) r.append(el('i')); b.append(r); } if (p.perk) b.append(el('small', '', p.perk)); b.append(el('small', 'era', p.era)); b.onclick = () => { if (got === null) { send({ part: i }); sfx.bolt(); buzz([20, 40, 20, 40, 60]); } }; row.append(b); return b; });
      return (x) => { if (x.got !== null && got === null) { got = x.got; B[got].classList.add('on'); row.classList.add('set'); h.textContent = 'BOLTED ON!'; kick(); } };
    },
    sling(v0) {
      let v = v0, drag = null, sentAim = 0; const h = el('div', 'shout'); h.style.fontSize = '30px'; const cv = canvas(10, 10), g = cv.getContext('2d'), wrap = el('div', 'grow'); wrap.append(cv); cv.style.cssText = 'width:100%;height:100%;touch-action:none;display:block;cursor:grab'; body.append(h, wrap); body.style.padding = '10px'; let ready = false;
      const fit = () => { const r = wrap.getBoundingClientRect(); if (r.width && (cv.width !== Math.round(r.width * 2) || cv.height !== Math.round(r.height * 2))) { cv.width = r.width * 2; cv.height = r.height * 2; } return Math.min(cv.width, cv.height); };
      // the big screen shows the arena tilted, so undo the tilt: what you see is where you go
      const vec = () => { if (!drag) return [0, 0]; const m = Math.min(1, Math.hypot(drag[0], drag[1])), ax = -drag[0], ay = -drag[1] / 0.62, l = Math.hypot(ax, ay) || 1; return [(ax / l) * m, (ay / l) * m]; };
      const at = (e) => { const r = cv.getBoundingClientRect(), s = Math.min(r.width, r.height) * 0.42; return [(e.clientX - r.left - r.width / 2) / s, (e.clientY - r.top - r.height / 2) / s]; }; let org = null;
      cv.onpointerdown = (e) => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {} org = at(e); drag = [0, 0]; buzz(12); }; cv.onpointermove = (e) => { if (!org) return; const a = at(e), o = drag && Math.hypot(...drag); drag = [a[0] - org[0], a[1] - org[1]]; const m = Math.hypot(...drag); if (Math.floor(Math.min(1, m) * 6) !== Math.floor(Math.min(1, o) * 6)) { buzz(8); sfx.click(0.2); } if (performance.now() - sentAim > 90) { sentAim = performance.now(); send({ aim: vec() }); } };
      cv.onpointerup = () => { if (!org) return; const f = vec(); if (Math.hypot(...f) > 0.12) { if (M.T >= v.cd && M.T >= v.t0) { send({ fling: f }); buzz(45); sfx.whoosh(); kick(); } else { buzz([15, 30, 15]); send({ aim: [0, 0] }); } } else send({ aim: [0, 0] }); org = drag = null; }; cv.onpointercancel = () => { org = drag = null; send({ aim: [0, 0] }); };
      loop.push(() => {
        const s = fit(), W = cv.width, H = cv.height, cx = W / 2, cy = H / 2, p = mine(); if (!p || !s) return; g.clearRect(0, 0, W, H); const { O, L } = pen(g, 9), r = s * 0.42, left = v.cd - M.T, k = clamp(1 - left / v.reload, 0, 1), on = k >= 1 && M.T >= v.t0; if (on && !ready) { buzz(15); sfx.pop(); } ready = on;
        O(cx, cy, r, 'rgba(255,255,255,.28)', 0); g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.lineWidth = 18; g.strokeStyle = on ? C.mint : CREAM; g.stroke(); g.lineWidth = 6; g.strokeStyle = INK; g.beginPath(); g.arc(cx, cy, r + 12, 0, 7); g.stroke();
        let px = cx, py = cy; if (drag) { const m = Math.hypot(...drag) || 1, q = Math.min(1, m); px = cx + (drag[0] / m) * q * r; py = cy + (drag[1] / m) * q * r; const nx = -(py - cy), ny = px - cx, l = Math.hypot(nx, ny) || 1; for (const d of [-1, 1]) { L([cx + (nx / l) * r * 0.55 * d, cy + (ny / l) * r * 0.55 * d, px, py], INK, 26); L([cx + (nx / l) * r * 0.55 * d, cy + (ny / l) * r * 0.55 * d, px, py], C.tomato, 13); } const a = Math.atan2(cy - py, cx - px); g.save(); g.translate(cx, cy); g.rotate(a); g.beginPath(); const e = r * (0.35 + q * 0.6); g.moveTo(r * 0.1, -14); g.lineTo(e - 40, -14); g.lineTo(e - 40, -44); g.lineTo(e + 20, 0); g.lineTo(e - 40, 44); g.lineTo(e - 40, 14); g.lineTo(r * 0.1, 14); g.closePath(); g.fillStyle = on ? C.yellow : '#b9ab98'; g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); g.restore(); }
        head(g, p, px, py, s * 0.3); if (!drag) text(g, 'PULL BACK', cx, cy + r * 0.62, s * 0.065, { fill: CREAM, stroke: s * 0.02 });
      });
      return (x) => { if (x.dmg > v.dmg) { buzz(Math.min(220, 40 + (x.dmg - v.dmg) * 8)); kick('bad'); sfx.hit(0.6); } v = x; h.textContent = x.won ? 'YOU WON THE YARD!' : x.dmg ? `${x.dmg}% BASHED` : 'LAUNCH YOURSELF!'; if (x.won) { buzz([60, 40, 60, 40, 240]); sfx.fanfare(); } };
    },
    drop(v0) {
      let v = v0; const h = el('div', 'shout', ord(v0.place - 1) + '. SCRAPPED!'); const cv = canvas(600, 600), g = cv.getContext('2d'); cv.style.cssText = 'width:min(92cqw,54cqh);height:auto;touch-action:none;cursor:crosshair'; body.append(h, cv, el('div', 'note', 'Not done yet. Tap the arena to drop tyres on them.')); buzz([250, 80, 250]); kick('bad'); let mark = null;
      cv.onpointerdown = (e) => { e.preventDefault(); if (M.T < v.ready || v.end) { buzz(10); return; } const r = cv.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 2 - 1, y = ((e.clientY - r.top) / r.height) * 2 - 1; mark = [x, y, performance.now()]; send({ drop: [x / 0.92, y / 0.92] }); buzz(40); sfx.fall(); };
      loop.push(() => { const { O, L } = pen(g, 9); g.clearRect(0, 0, 600, 600); const k = clamp(1 - (v.ready - M.T) / 5, 0, 1); O(300, 300, 280, '#ffdf9a'); L([300, 40, 300, 560], 'rgba(0,0,0,.12)', 6); L([40, 300, 560, 300], 'rgba(0,0,0,.12)', 6); if (mark && performance.now() - mark[2] < 1100) O(300 + mark[0] * 300, 300 + mark[1] * 300, 34, null, 22); if (k < 1) { g.globalAlpha = 0.75; g.beginPath(); g.moveTo(300, 300); g.arc(300, 300, 280, -Math.PI / 2, -Math.PI / 2 + (1 - k) * Math.PI * 2); g.fillStyle = INK; g.fill(); g.globalAlpha = 1; } else text(g, 'TAP!', 300, 300, 80, { fill: C.tomato }); });
      return (x) => { v = x; };
    },
    podium(v) {
      const w = v.place === 0, old = me.load(), k = v.night; let m = old; if (!done.has(k)) { done.add(k); m = me.save({ scrap: old.scrap + v.score, nights: old.nights + 1, wins: old.wins + (w ? 1 : 0) }); }
      const L = me.level(m.scrap); body.style.overflow = 'auto'; body.append(el('div', 'shout', w ? 'CHAMPION!' : ord(v.place) + ' PLACE'), el('div', 'note', v.score + ' scrap tonight')); const box = el('div', 'level'); box.append(el('h3', '', L.title)); const bar = el('div', 'bar'), i = el('i'); bar.append(i); box.append(bar, el('div', '', L.next ? `${L.need} more scrap to become ${L.next}` : 'Top of the heap. Nothing left to prove.')); setTimeout(() => { i.style.width = Math.max(4, L.k * 100) + '%'; }, 200); body.append(box);
      const s = el('div', 'stack'); if (v.host) s.append(btn('PLAY AGAIN', 't xl', () => send({ cmd: 'start' }))); if (canShare) s.append(btn('SHARE MY BOT', 'y', (b) => share(mine(), v, b))); if (v.host) s.append(btn(solo ? 'CHANGE BOTS' : 'BACK TO LOBBY', 'w sm', () => send({ cmd: 'lobby' }))); body.append(s); buzz(w ? [60, 50, 60, 50, 300] : 80); if (w) sfx.fanfare();
      return () => {};
    },
  };
  function redraw() {
    const d = document.createElement('dialog'), p = mine(); const b = drawBox({ start: p?.faceRef?.face || [], max: 680 }); d.className = 'stack'; d.append(b.el); const r = el('div', 'row'); r.append(btn('RANDOM', 'w', () => b.set(randomFace())), btn('UNDO', 'w', () => b.undo()), btn('DONE', 't', () => { if (b.strokes.length) { send({ face: b.strokes }); me.save({ face: b.strokes }); } d.close(); })); d.append(r); d.onclose = () => d.remove(); d.style.containerType = 'normal'; document.body.append(d); d.showModal();
  }
  function header() {
    const p = mine(); if (!p) return; const k = p.name + p.color + p.faceRef?.v + isMuted(); if (k === topKey) return; topKey = k; top.innerHTML = ''; root.style.setProperty('--me', p.color); top.append(HEAD(p), el('b', '', p.name)); const m = el('button', '', isMuted() ? 'SOUND OFF' : 'SOUND ON'); m.onclick = () => { unlock(); setMuted(!isMuted()); header(); }; top.append(m); if (onLeave) { const x = el('button', '', 'LEAVE'); x.onclick = onLeave; top.append(x); }
  }
  link.on((m) => {
    M.take(m); if (m.t === 'face') { header(); return; } if (m.t !== 'v') return; header(); const v = M.v, k = v.v + v.k;
    if (k !== key) { key = k; loop.length = 0; main = null; body.remove(); body.innerHTML = ''; body.removeAttribute('style'); root.append(body); root.style.setProperty('--me', mine()?.color || ''); cur = V[v.v]?.(v) || null; }
    if (typeof cur === 'function') cur(v);
  });
  return { M, destroy() { alive = false; removeEventListener('keydown', kd); removeEventListener('keyup', ku); root.innerHTML = ''; } };
}

/** A poster of your bot, for bragging. */
export function poster(p, v) {
  const c = canvas(1080, 1350), g = c.getContext('2d'); sunburst(g, 1080, 1350, p.color, 0, 540, 700); text(g, v.place === 0 ? 'CHAMPION' : ord(v.place) + ' PLACE', 540, 150, 130, { fill: CREAM, stroke: 32, drop: 14, max: 940 }); bot(g, p, 520, 1070, 720, { t: 0.2 }); text(g, p.name, 540, 1165, 84, { fill: '#ffc800', stroke: 24, max: 900 }); g.fillStyle = INK; g.fillRect(0, 1235, 1080, 115); text(g, 'BUILT FROM JUNK AT ' + location.host.toUpperCase(), 540, 1293, 40, { fill: CREAM, max: 980 }); raccoon(g, 940, 1130, 190, 1); return c;
}
async function share(p, v, b) {
  if (!p) return; const blob = await new Promise((r) => poster(p, v).toBlob(r, 'image/png')), file = new File([blob], 'my-kkscrap-bot.png', { type: 'image/png' });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: `My bot ${p.name} came ${ord(v.place).toLowerCase()} in KKSCRAP. ${location.origin}` }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); b.textContent = 'SAVED!';
}

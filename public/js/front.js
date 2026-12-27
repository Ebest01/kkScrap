import { GAMES, loaner } from '/shared/games/index.js';
import { LIMITS } from '/shared/room.js';
import { randomFace, rng } from '/shared/util.js';
import { C, INK, CREAM, bot, item, head, sunburst, pen, text, raccoon } from './art.js';
import { mountStage } from './stage.js';
import { localRoom } from './local.js';
import { rushStill } from './rush-ui.js';
import { plansInto } from './shop.js';
const $ = (s) => document.getElementById(s);
// The telly on the front page is a real party, played by robots, running in this page.
const L = localRoom({ limits: LIMITS.pass, me: { name: 'Gran', face: randomFace() }, bots: 5, rounds: 3 }); mountStage($('demo'), L.tv); L.go(); const gran = L.room.players[0]; gran.bot = true; Object.defineProperty(L.room, 'humans', { get() { return this.players.filter((p) => p === gran); } }); L.room.command({ cmd: 'start' });
setInterval(() => { if (L.room.phase === 'podium' && L.room.t - (L.pod ??= L.room.t) > 9) { L.pod = undefined; L.room.command({ cmd: 'start' }); } }, 500);
let on = true; new IntersectionObserver(([e]) => { on = e.isIntersecting; }).observe($('demo')); const tick = L.room.tick.bind(L.room); L.room.tick = (dt) => { if (on) tick(dt); };

const face = (n) => ({ face: randomFace(rng(n)), graf: [], v: 1 }), P = [{ color: '#ff4326', faceRef: face(4), parts: { weapon: ['rollingpin', 1], hat: ['duck', 3], armour: ['toaster', 1], legs: ['skates', 1] } }, { color: '#2f9bff', faceRef: face(9), parts: { weapon: ['brolly', 1], hat: ['cone', 1], armour: ['boombox', 1], legs: ['pogo', 1], engine: ['lavalamp', 1] } }];
const S = (id, bg) => { const c = $(id), g = c.getContext('2d'); g.beginPath(); g.roundRect(0, 0, 560, 360, 30); g.clip(); sunburst(g, 560, 360, bg, 0.3); return g; };
function pics() {
  let g = S('s1', C.sky); pen(g, 9).R(190, 26, 180, 390, 30, INK); pen(g, 5).R(204, 52, 152, 330, 12, CREAM); head(g, P[0], 280, 170, 150); pen(g, 8).L([330, 300, 352, 232], INK, 26); pen(g, 8).L([330, 300, 352, 232], '#ffc9a3', 15); raccoon(g, 80, 260, 190, 1);
  g = S('s2', C.orange); [['toaster', 110, 120], ['lavalamp', 280, 100], ['gnome', 450, 125], ['vinyl', 190, 250], ['kettle', 370, 255]].forEach(([i, x, y], k) => item(g, i, x, y, 135, (k % 2 ? -1 : 1) * 0.12));
  g = S('s3', '#51365f'); g.beginPath(); g.ellipse(280, 300, 250, 90, 0, 0, 7); g.fillStyle = C.yellow; g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); bot(g, P[0], 180, 300, 200, { seed: 1 }); bot(g, P[1], 390, 315, 200, { flip: true, seed: 2, swing: -0.5 }); text(g, 'BONK!', 285, 60, 58, { fill: C.yellow, stroke: 16, rot: -0.1 });
  rushStill($('rushpic'));
}
document.fonts.load('20px Bungee').then(pics, pics);
const guest = loaner(); for (const G of Object.values(GAMES)) { const d = document.createElement('div'); d.style.setProperty('--c', C[G.color]); if (G.color === 'cobalt') d.className = 'dark'; const h = document.createElement('h3'), p = document.createElement('p'), s = document.createElement('small'); h.textContent = G.name; p.textContent = G.how; s.textContent = G.free ? 'Free' : G.id === guest ? 'Free today' : 'Party Pass'; d.append(h, p, s); $('glist').append(d); }
fetch('/api/config').then((r) => r.json()).then((c) => plansInto($('plans'), c, (t) => { $('msg').textContent = t; })).catch(() => {});

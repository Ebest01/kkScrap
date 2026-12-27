// Serverless demo: solo play against robots, plus Magnet Rush without a leaderboard.
import { startSolo } from '../public/js/solo.js';
import { mountRush } from '../public/js/rush-ui.js';
import { LIMITS } from '../shared/room.js';
import { canvas, sunburst, yard, bot, raccoon, bubble, C } from '../public/js/art.js';
import { randomFace, rng } from '../shared/util.js';
const app = document.getElementById('app'); let stop = null;
function menu() {
  stop?.(); app.className = 'demo'; app.removeAttribute('style'); app.innerHTML = '<canvas aria-hidden="true"></canvas><div class="pick"><h1 class="logo" aria-label="KKSCRAP"><i>K</i><i>K</i><i>S</i><i>C</i><i>R</i><i>A</i><i>P</i></h1><p>Win junk. Bolt it on. Wreck everyone.</p><button class="btn t xl" id="solo">FIGHT THE ROBOTS</button><button class="btn p" id="rush">MAGNET RUSH</button></div>';
  const cv = app.firstChild, g = cv.getContext('2d'); let on = true; const P = [['#ff4326', 4, { weapon: ['rollingpin', 1], hat: ['duck', 3], armour: ['toaster', 1], legs: ['skates', 1] }], ['#2f9bff', 9, { weapon: ['brolly', 1], hat: ['cone', 1], armour: ['boombox', 1], legs: ['pogo', 1], engine: ['lavalamp', 1] }], ['#12b57a', 21, { weapon: ['vinyl', 3], hat: ['gnome', 1], armour: ['telly', 1], legs: ['chair', 1], engine: ['kettle', 1] }]].map(([color, s, parts]) => ({ color, parts, faceRef: { face: randomFace(rng(s)), graf: [], v: 1 } }));
  const draw = (t) => { if (!on || !cv.isConnected) return; requestAnimationFrame(draw); t /= 1000; const d = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = W * d; cv.height = H * d; } g.setTransform(d, 0, 0, d, 0, 0); sunburst(g, W, H, C.yellow, t); yard(g, W, H, t, H * 0.2); const s = Math.min(H * 0.36, W * 0.42), n = W > 760 ? 3 : 2; for (let i = 0; i < n; i++) bot(g, P[i], W * (n === 3 ? [0.14, 0.86, 0.72][i] : [0.24, 0.76][i]), H * 0.97, s, { t, seed: i * 2, flip: i > 0 }); if (W > 760) { raccoon(g, W * 0.3, H * 0.88, H * 0.24, t); bubble(g, 'No app. No sign-up. No refunds on the smell.', W * 0.3 + H * 0.13, H * 0.8, 230, 18); } }; requestAnimationFrame(draw);
  document.getElementById('solo').onclick = () => { on = false; startSolo(app, { limits: LIMITS.pass, home: menu, canShare: false }); };
  document.getElementById('rush').onclick = () => { on = false; app.className = ''; app.innerHTML = ''; const r = mountRush(app, { online: false, onExit: menu }); stop = () => { r.destroy(); stop = null; }; };
}
document.fonts.load('20px Bungee').then(menu, menu);

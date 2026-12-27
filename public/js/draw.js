// A finger-painting box. Produces compact strokes in a 0..100 square.
import { PENS } from '/shared/util.js';
import { strokes as paint } from './art.js';
export function drawBox({ start = [], under, max = 700, onChange, color = 0 } = {}) {
  const el = document.createElement('div'); el.className = 'stack'; el.style.alignItems = 'center'; el.style.maxWidth = 'none';
  el.innerHTML = '<div class="canvasbox"><canvas width="600" height="600" aria-label="Drawing area"></canvas></div><div class="pens"></div>';
  const box = el.firstChild, cv = box.firstChild, g = cv.getContext('2d'), pens = el.lastChild; let S = start.slice(), pen = color, cur = null, wide = 5;
  const redraw = () => { g.clearRect(0, 0, 600, 600); if (under) under(g); paint(g, S, 0, 0, 600); };
  PENS.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', c); b.setAttribute('aria-label', 'Pen ' + (i + 1)); b.className = i === pen ? 'on' : ''; b.onclick = () => { pen = i; [...pens.children].forEach((x, j) => x.classList.toggle('on', j === i)); }; pens.append(b); });
  const pts = () => S.reduce((n, s) => n + s.p.length / 2, 0);
  const at = (e) => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(100, Math.round(((e.clientX - r.left) / r.width) * 100))), Math.max(0, Math.min(100, Math.round(((e.clientY - r.top) / r.height) * 100)))]; };
  cv.onpointerdown = (e) => { if (pts() >= max) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {} cur = { c: pen, w: wide, p: at(e) }; S.push(cur); redraw(); };
  cv.onpointermove = (e) => { if (!cur || pts() >= max) return; const [x, y] = at(e), n = cur.p.length; if (Math.hypot(x - cur.p[n - 2], y - cur.p[n - 1]) < 2) return; cur.p.push(x, y); redraw(); };
  cv.onpointerup = cv.onpointercancel = () => { if (cur) { cur = null; onChange?.(S); } };
  redraw();
  return { el, get strokes() { return S; }, set(s) { S = s.slice(); redraw(); onChange?.(S); }, undo() { S.pop(); redraw(); onChange?.(S); }, width(w) { wide = w; } };
}

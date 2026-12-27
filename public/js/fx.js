// Particles, floating words, screen shake.
import { text, INK, bolt, CREAM } from './art.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export class FX {
  constructor() { this.a = []; this.shakeV = 0; this.flashV = 0; }
  burst(x, y, n, colors, o = {}) {
    if (this.a.length > 700) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (o.v || 500) * (0.3 + Math.random()); this.a.push({ k: o.k || 'bit', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0), r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, s: (o.s || 14) * (0.5 + Math.random()), c: colors[i % colors.length], l: 0, d: (o.d || 0.9) * (0.6 + Math.random() * 0.7), g: o.g ?? 1100 }); }
  }
  confetti(W, n = 6) { if (this.a.length < 260) for (let i = 0; i < n; i++) this.a.push({ k: 'bit', x: Math.random() * W, y: -20, vx: (Math.random() - 0.5) * 120, vy: 180 + Math.random() * 160, r: 0, vr: (Math.random() - 0.5) * 12, s: 16, c: ['#ff4326', '#ffc800', '#0fb5a6', '#2946f0', '#ff7ab8'][Math.floor(Math.random() * 5)], l: 0, d: 5, g: 20 }); }
  say(str, x, y, size, fill = CREAM, d = 1.1) { this.a.push({ k: 'say', str, x, y, vx: 0, vy: -70, s: size, c: fill, l: 0, d, g: 0, r: (Math.random() - 0.5) * 0.16, vr: 0 }); }
  ring(x, y, s, c) { this.a.push({ k: 'ring', x, y, vx: 0, vy: 0, s, c, l: 0, d: 0.45, g: 0, r: 0, vr: 0 }); }
  add(o) { this.a.push({ vx: 0, vy: 0, l: 0, d: 1, g: 0, r: 0, vr: 0, ...o }); }
  shake(v) { if (!calm) this.shakeV = Math.max(this.shakeV, v); }
  flash(v = 0.8) { if (!calm) this.flashV = Math.max(this.flashV, v); }
  before(g) { if (this.shakeV > 0.5) g.translate((Math.random() - 0.5) * this.shakeV, (Math.random() - 0.5) * this.shakeV); }
  draw(g, W, H, dt) {
    this.shakeV *= Math.exp(-dt * 7);
    for (const p of this.a) {
      p.l += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.r += p.vr * dt;
      const k = p.l / p.d; if (k >= 1) continue;
      if (p.k === 'bit') { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; const s = p.s * (k > 0.7 ? (1 - k) / 0.3 : 1); g.fillRect(-s / 2, -s / 3, s, s * 0.66); g.restore(); } else if (p.k === 'bolt') bolt(g, p.x, p.y, p.s * (1 - k * 0.5), p.r);
      else if (p.k === 'smoke') { g.globalAlpha = (1 - k) * 0.7; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.s * (1 + k * 2.4), 0, 7); g.fill(); g.globalAlpha = 1; } else if (p.k === 'ring') { g.globalAlpha = 1 - k; g.lineWidth = 16 * (1 - k); g.strokeStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.s * (0.3 + k), 0, 7); g.stroke(); g.globalAlpha = 1; } else if (p.k === 'say') { const pop = p.l < 0.12 ? 0.4 + (p.l / 0.12) * 0.8 : p.l < 0.2 ? 1.2 - (p.l - 0.12) * 2.5 : 1; g.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1; text(g, p.str, p.x, p.y, p.s * pop, { fill: p.c, stroke: p.s * 0.24, rot: p.r }); g.globalAlpha = 1; } else if (p.k === 'fn') p.fn(g, p, k);
    }
    this.a = this.a.filter((p) => p.l < p.d);
    if (this.flashV > 0.02) { g.globalAlpha = Math.min(1, this.flashV); g.fillStyle = '#fff'; g.fillRect(-50, -50, W + 100, H + 100); g.globalAlpha = 1; this.flashV *= Math.exp(-dt * 9); }
  }
}
export { INK };

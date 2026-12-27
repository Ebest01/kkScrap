// The drums stop. You don't.
import { clamp } from '../util.js';
/** Average drift (ms) of a tap series against the period, plus a charge for missing or extra taps. */
export function drift(taps, period, want) {
  if (taps.length < 3) return 999;
  let sum = 0;
  for (let i = 1; i < taps.length; i++) sum += Math.min(Math.abs(taps[i] - taps[i - 1] - period), period);
  // where you ended up compared with where the beat ended up
  const wander = Math.abs(taps[taps.length - 1] - taps[0] - period * (taps.length - 1)) / taps.length;
  return Math.round(sum / (taps.length - 1) * 0.6 + wander * 0.4 + Math.max(0, Math.abs(taps.length - want) - 1) * 45);
}
export default {
  id: 'deadbeat', name: 'DEAD BEAT', tag: 'THE DRUMS STOP. YOU DON\'T.', color: 'cobalt', free: false,
  how: 'Tap along to the beat. When the music dies, keep tapping at the same speed!',
  create({ P, r, now, ev }) {
    const OF = 2, LEAD = 8, HUSH = 10;
    let n = 0, stage, until, start, period, taps, seen, err = {}, plan;
    const total = Object.fromEntries(P.map((p) => [p.id, 0]));
    const deal = () => {
      n++; stage = 'beat'; period = 60 / r.int(88, 138); start = now() + 1.6;
      until = start + period * (LEAD + HUSH) - period / 2;
      taps = {}; seen = {}; err = {}; plan = {};
      for (const p of P) { taps[p.id] = []; if (p.bot) plan[p.id] = { next: start + r.range(0, 0.05), p: period * (1 + r.gauss() * 0.045), sd: r.range(0.01, 0.045) }; }
      ev('deal');
    };
    const hush = () => start + (LEAD - 0.5) * period;
    const tap = (id, at) => {
      if (stage !== 'beat') return;
      if (now() >= hush() && taps[id].length < 40) taps[id].push(at);
      seen[id] = (seen[id] || 0) + 1; ev('tap', { id });
    };
    deal();
    return {
      input(p, m) { if (Number.isFinite(m.at)) tap(p.id, m.at); }, // phone clock in ms: only gaps between taps matter
      tick() {
        const t = now();
        if (stage === 'beat') {
          for (const id in plan) { const b = plan[id]; if (t >= b.next) { tap(id, b.next * 1000); b.next += (t < hush() ? period : b.p) + r.gauss() * b.sd; } }
          if (t >= until) {
            stage = 'show'; until = t + 5.5;
            for (const p of P) { err[p.id] = drift(taps[p.id], period * 1000, HUSH); total[p.id] += Math.round(clamp(200 - err[p.id], 0, 200)); }
            ev('verdict');
          }
        } else if (t >= until) { if (n < OF) deal(); else this.done = true; }
      },
      pub: () => ({ stage, n, of: OF, until, start, period, lead: LEAD, hush: HUSH, seen, total, err: stage === 'show' ? err : null, lanes: stage === 'show' ? Object.fromEntries(P.map((p) => [p.id, taps[p.id].map((x) => Math.round(((x - taps[p.id][0]) / 1000 / period) * 100) / 100)])) : null }),
      view: (p) => ({ v: 'beat', k: 'beat' + n, stage, start, period, lead: LEAD, err: stage === 'show' ? err[p.id] : null }),
      results: () => P.map((p) => ({ id: p.id, v: total[p.id], label: total[p.id] + ' groove' })),
    };
  },
};

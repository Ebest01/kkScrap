// Scratch the rust off your own phone and name the junk underneath.
import { ITEM_IDS } from '../parts.js';
export default {
  id: 'rust', name: 'RUST BUCKET', tag: 'SCRATCH. SQUINT. SHOUT.', color: 'orange', free: false,
  how: 'Rub the rust off your phone. Name the junk underneath before the others!',
  create({ P, r, now, ev }) {
    const OF = 4, ids = r.shuffle(ITEM_IDS);
    let n = 0, stage, until, start, item, opts, done, lock, gain, plan;
    const total = Object.fromEntries(P.map((p) => [p.id, 0]));
    const deal = () => {
      item = ids[n]; n++; stage = 'rub'; start = now(); until = now() + 13; done = []; lock = {}; gain = {}; plan = {};
      opts = r.shuffle([item, ...r.shuffle(ITEM_IDS.filter((x) => x !== item)).slice(0, 3)]);
      for (const p of P) if (p.bot) plan[p.id] = now() + r.range(3, 10);
      ev('rub');
    };
    const right = (id) => {
      gain[id] = Math.max(20, 100 - done.length * 15 - Math.round((now() - start) * 2)); total[id] += gain[id]; done.push(id);
      ev('found', { id, first: done.length === 1 });
    };
    deal();
    return {
      input(p, m) {
        if (stage !== 'rub' || done.includes(p.id) || now() < (lock[p.id] || 0) || !opts.includes(m.a)) return;
        if (m.a === item) right(p.id); else { lock[p.id] = now() + 2.5; ev('wrong', { id: p.id }); }
      },
      tick() {
        const t = now();
        if (stage === 'rub') {
          for (const id in plan) if (t >= plan[id]) { delete plan[id]; right(id); }
          if (P.every((p) => done.includes(p.id) || p.on === false)) until = Math.min(until, t + 0.5);
          if (t >= until) { stage = 'show'; until = t + 3.2; ev('unrust'); }
        } else if (t >= until) { if (n < OF) deal(); else this.done = true; }
      },
      pub: () => ({ stage, n, of: OF, until, start, done, lock, total, gain, item: stage === 'show' ? item : null }),
      view: (p) => ({ v: 'rust', k: 'rust' + n, stage, until, item, opts, lock: lock[p.id] || 0, ok: done.includes(p.id), gain: gain[p.id] || 0 }),
      results: () => P.map((p) => ({ id: p.id, v: total[p.id], label: total[p.id] + ' pts' })),
    };
  },
};

// Dibs: pick a crate. Alone? It's yours. Shared? Nobody gets a thing.
import { clamp } from '../util.js';
export default {
  id: 'dibs', name: 'DIBS', tag: 'WANT WHAT NOBODY WANTS', color: 'teal', free: true,
  how: 'Secretly pick a crate. If anyone else picks it too, you both get nothing!',
  create({ P, r, now, ev, stat }) {
    const OF = 4, N = clamp(Math.ceil(P.length * 0.8) + 1, 3, 9);
    let n = 0, stage, until, crates, pick, plan;
    const total = Object.fromEntries(P.map((p) => [p.id, 0]));
    const deal = () => {
      n++; stage = 'pick'; until = now() + 10; pick = {}; plan = {};
      const top = n === OF ? 200 : 100;
      crates = r.shuffle(Array.from({ length: N }, (_, i) => Math.max(10, Math.round((top * (1 - i / N)) / 10) * 10)));
      const sum = crates.reduce((a, v) => a + Math.sqrt(v), 0);
      for (const p of P) if (p.bot) {
        let x = r() * sum, c = 0;
        while (c < N - 1 && (x -= Math.sqrt(crates[c])) > 0) c++;
        plan[p.id] = { at: now() + r.range(1, 6), c };
      }
      ev('deal');
    };
    const reveal = () => {
      stage = 'show'; until = now() + 4.5;
      const by = {};
      for (const id in pick) (by[pick[id]] ??= []).push(id);
      let clash = 0;
      for (const c in by) {
        if (by[c].length === 1) total[by[c][0]] += crates[c];
        else { clash++; by[c].forEach((id) => stat(id, 'clashed')); }
      }
      ev('reveal', { clash });
    };
    deal();
    return {
      input(p, m) {
        if (stage === 'pick' && Number.isInteger(m.c) && m.c >= 0 && m.c < N) { if (pick[p.id] === undefined) ev('picked', { id: p.id }); pick[p.id] = m.c; }
      },
      tick() {
        const t = now();
        if (stage === 'pick') {
          for (const id in plan) if (pick[id] === undefined && t > plan[id].at) { pick[id] = plan[id].c; ev('picked', { id }); }
          if (P.every((p) => pick[p.id] !== undefined || p.on === false)) until = Math.min(until, t + 0.8);
          if (t >= until) reveal();
        } else if (t >= until) { if (n < OF) deal(); else this.done = true; }
      },
      pub: () => ({ stage, n, of: OF, until, crates, total, ready: Object.keys(pick), pick: stage === 'show' ? pick : null }),
      view: (p) => {
        const mine = pick[p.id];
        const alone = stage === 'show' && mine !== undefined && Object.values(pick).filter((c) => c === mine).length === 1;
        return { v: 'dibs', k: 'dibs' + n, stage, until, crates, mine, alone, total: total[p.id] };
      },
      results: () => P.map((p) => ({ id: p.id, v: total[p.id], label: total[p.id] + ' grabbed' })),
    };
  },
};

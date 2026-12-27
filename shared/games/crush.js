// Hold your nerve: the pot grows while you hold; the crusher drops at a secret time.
export const potAt = (e) => Math.round(10 * Math.max(0, e) + 5 * Math.max(0, e) ** 2);
export default {
  id: 'crush', name: 'CRUSH', tag: 'HOLD YOUR NERVE', color: 'tomato', free: true,
  how: 'Hold the button. Your pot grows. Let go before the crusher drops!',
  create({ P, r, now, ev, stat }) {
    const OF = 3;
    let n = 0, stage, until, start, slamAt, hold, plan;
    const total = Object.fromEntries(P.map((p) => [p.id, 0]));
    const ready = () => {
      n++; stage = 'ready'; until = now() + 4; hold = {}; plan = {}; slamAt = 0;
      for (const p of P) { hold[p.id] = { s: 'out', v: 0 }; if (p.bot) plan[p.id] = { join: now() + r.range(0.6, 3), nerve: 1.4 + r() ** 1.3 * 7.5 }; }
      ev('deal');
    };
    ready();
    const release = (id) => {
      const h = hold[id];
      if (stage === 'ready' && h.s === 'in') h.s = 'out';
      else if (stage === 'press' && h.s === 'in') { h.s = 'banked'; h.v = potAt(now() - start); total[id] += h.v; ev('bank', { id, v: h.v }); }
    };
    const slam = () => {
      stage = 'slam'; until = now() + 4;
      const flat = P.filter((p) => hold[p.id].s === 'in').map((p) => p.id);
      flat.forEach((id) => { hold[id].s = 'flat'; stat(id, 'crushed'); });
      ev('slam', { flat });
    };
    return {
      input(p, m) {
        const h = hold[p.id];
        if (m.hold && stage === 'ready') h.s = 'in';
        if (m.hold === false) release(p.id);
      },
      drop(p) { release(p.id); },
      tick() {
        const t = now();
        for (const p of P) {
          const b = plan[p.id], h = hold[p.id];
          if (!b) continue;
          if (stage === 'ready' && h.s === 'out' && t > b.join) { h.s = 'in'; ev('in', { id: p.id }); }
          if (stage === 'press' && h.s === 'in' && t - start > b.nerve) release(p.id);
        }
        if (stage === 'ready' && t >= until) { stage = 'press'; start = t; slamAt = t + 2 + r() ** 1.35 * 9.5; ev('press'); }
        else if (stage === 'press' && (t >= slamAt || !P.some((p) => hold[p.id].s === 'in'))) slam();
        else if (stage === 'slam' && t >= until) { if (n < OF) ready(); else this.done = true; }
      },
      pub: () => ({ stage, n, of: OF, until, start, hold, total, was: stage === 'slam' ? potAt(slamAt - start) : 0 }),
      view: (p) => ({ v: 'hold', k: 'crush' + n, stage, until, start, s: hold[p.id].s, got: hold[p.id].v, total: total[p.id] }),
      results: () => P.map((p) => ({ id: p.id, v: total[p.id], label: total[p.id] + ' banked' })),
    };
  },
};

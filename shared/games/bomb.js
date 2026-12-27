// Hot Bomb: it is literally on your phone. Holding pays. Exploding does not.
export default {
  id: 'bomb', name: 'HOT BOMB', tag: 'GET RID OF IT', color: 'pink', free: true,
  how: 'Holding the bomb earns scrap. Tap a friend to throw it before it blows!',
  create({ P, r, now, ev, stat }) {
    const OF = 3, count = P.length > 10 ? 3 : P.length > 5 ? 2 : 1;
    let n = 0, stage, until, bombs = [];
    const score = Object.fromEntries(P.map((p) => [p.id, 0]));
    const give = (b, id, from) => {
      b.at = id; b.since = now(); b.from = from;
      const p = P.find((x) => x.id === id);
      b.botAt = p.bot ? now() + r.range(0.6, 2.6) : Infinity;
      ev('toss', { to: id, from });
    };
    const free = (not) => P.filter((p) => p.on !== false && !bombs.some((b) => b.at === p.id) && p.id !== not);
    const wave = () => {
      n++; stage = 'live'; bombs = [];
      const who = r.shuffle(P.filter((p) => p.on !== false));
      for (let i = 0; i < Math.min(count, Math.max(1, who.length - 1)); i++) {
        const b = { fuse: now() + r.range(9, 19) + i * 3, born: now() };
        bombs.push(b); if (who[i]) give(b, who[i].id, null);
      }
    };
    const settle = (b) => { if (b.at) { const e = now() - b.since; score[b.at] += e * 12; b.since = now(); } };
    const toss = (b, to) => {
      const from = b.at; settle(b); give(b, to, from);
    };
    wave();
    return {
      input(p, m) {
        const b = bombs.find((x) => x.at === p.id);
        if (stage !== 'live' || !b || now() - b.since < 0.35) return;
        if (free(p.id).some((x) => x.id === m.to)) toss(b, m.to);
      },
      drop(p) { const b = bombs.find((x) => x.at === p.id); const f = free(p.id); if (b && f.length) toss(b, r.pick(f).id); },
      tick() {
        const t = now();
        if (stage === 'live') {
          for (const b of bombs.slice()) {
            if (t >= b.botAt) { const f = free(b.at); if (f.length) toss(b, r.pick(f).id); }
            if (t >= b.fuse) {
              settle(b); score[b.at] -= 90; stat(b.at, 'boomed');
              ev('boom', { id: b.at }); bombs.splice(bombs.indexOf(b), 1);
            }
          }
          if (!bombs.length) { stage = 'smoke'; until = t + 3; ev('smoke'); }
        } else if (t >= until) { if (n < OF) wave(); else this.done = true; }
      },
      // heat is a deliberately fuzzy hint: it starts climbing at a fixed age, not from the real fuse
      pub: () => ({ stage, n, of: OF, bombs: bombs.map((b) => ({ at: b.at, since: b.since, born: b.born, from: b.from })), score: Object.fromEntries(Object.entries(score).map(([k, v]) => [k, Math.round(v)])) }),
      view: (p) => {
        const b = bombs.find((x) => x.at === p.id);
        return { v: 'bomb', k: 'bomb', have: !!b, born: b?.born, since: b?.since, stage, who: b ? free(p.id).map((x) => x.id) : [], at: bombs.map((x) => x.at), score: Math.round(score[p.id]) };
      },
      results: () => P.map((p) => ({ id: p.id, v: Math.round(score[p.id]), label: Math.round(score[p.id]) + ' scrap' })),
    };
  },
};

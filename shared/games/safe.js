// Safecracker: feel for the click with your thumb.
export default {
  id: 'safe', name: 'SAFECRACKER', tag: 'FEEL FOR THE CLICK', color: 'mint', free: false,
  how: 'Turn the dial slowly. When it jumps, hit LOCK IT. Crack three numbers to win!',
  create({ P, r, now, ev, stat }) {
    const start = now(), until = start + 45, N = 40;
    const st = {};
    let order = 0;
    for (const p of P) {
      const s = [r.int(6, 34)];
      while (s.length < 3) { const x = r.int(0, N - 1); if (Math.min(Math.abs(x - s[s.length - 1]), N - Math.abs(x - s[s.length - 1])) > 7) s.push(x); }
      st[p.id] = { s, n: 0, jam: 0, t: 0, bot: p.bot ? now() + r.range(5, 11) : Infinity };
    }
    let end = 0;
    const crack = (id) => {
      const x = st[id]; x.n++;
      if (x.n === 3) { x.t = now() - start; x.place = order++; ev('open', { id, first: x.place === 0 }); } else ev('crack', { id });
    };
    return {
      input(p, m) {
        const x = st[p.id];
        if (x.n >= 3 || now() < x.jam || !Number.isInteger(m.num)) return;
        const d = Math.abs(m.num - x.s[x.n]);
        if (Math.min(d, N - d) <= 1) crack(p.id); else { x.jam = now() + 1.5; stat(p.id, 'jammed'); ev('jam', { id: p.id }); }
      },
      tick() {
        const t = now();
        for (const id in st) if (t >= st[id].bot && st[id].n < 3) { st[id].bot = t + r.range(5, 11); crack(id); }
        if (!end && (t >= until || P.every((p) => st[p.id].n >= 3 || p.on === false))) end = t + 2;
        if (end && t >= end) this.done = true;
      },
      pub: () => ({ until, start, n: Object.fromEntries(P.map((p) => [p.id, st[p.id].n])), t: Object.fromEntries(P.map((p) => [p.id, st[p.id].t])), jam: Object.fromEntries(P.map((p) => [p.id, st[p.id].jam])) }),
      view: (p) => ({ v: 'safe', k: 'safe', until, n: st[p.id].n, num: st[p.id].s[st[p.id].n] ?? null, of: N, jam: st[p.id].jam }),
      results: () => P.map((p) => { const x = st[p.id]; return { id: p.id, v: x.n * 1000 + (x.n === 3 ? 500 - x.t : 0), label: x.n === 3 ? x.t.toFixed(1) + 's' : x.n + ' of 3' }; }),
    };
  },
};

// Snap, but with junk.
import { ITEM_IDS } from '../parts.js';
export default {
  id: 'slap', name: 'SLAP!', tag: 'TWO THE SAME? SLAP!', color: 'yellow', free: true,
  how: 'Watch the big screen. Slap when the SAME junk comes up twice in a row!',
  create({ P, r, now, ev, stat }) {
    const TOTAL = 34, set = r.shuffle(ITEM_IDS).slice(0, 7);
    const deck = [r.pick(set)];
    let since = 0;
    while (deck.length < TOTAL) {
      const last = deck[deck.length - 1], prev = deck[deck.length - 2];
      if (since > 1 && last !== prev && (since > 5 || r.chance(0.3))) { deck.push(last); since = 0; continue; }
      // near misses (A, B, A) keep everyone twitchy
      const tease = prev && prev !== last && r.chance(0.35);
      deck.push(tease ? prev : r.pick(set.filter((x) => x !== last))); since++;
    }
    let i = -1, next = now() + 1.2, shown = 0, order = [], acted = {}, plan = {}, matches = 0;
    const score = Object.fromEntries(P.map((p) => [p.id, 0])), last = {};
    const isMatch = () => i > 0 && deck[i] === deck[i - 1];
    const slap = (id) => {
      if (i < 0 || acted[id] === i) return;
      acted[id] = i;
      if (isMatch()) {
        const pts = order.length === 0 ? 3 : order.length === 1 ? 2 : 1;
        order.push(id); score[id] += pts; last[id] = { n: i, ok: true, txt: '+' + pts };
        ev('slap', { id, ok: true, pts, first: order.length === 1 });
      } else { score[id] -= 2; stat(id, 'misslap'); last[id] = { n: i, ok: false, txt: '-2' }; ev('slap', { id, ok: false }); }
    };
    return {
      input(p, m) { if (m.slap) slap(p.id); },
      tick() {
        const t = now();
        if (t >= next) {
          i++;
          if (i >= TOTAL) { i = TOTAL - 1; this.done = true; return; }
          shown = t; order = []; plan = {};
          const match = isMatch();
          if (match) matches++;
          next = t + (match ? 1.75 : Math.max(0.72, 1.15 - i * 0.014));
          for (const p of P) if (p.bot) {
            if (match && r.chance(0.86)) plan[p.id] = t + r.range(0.42, 1.25);
            else if (!match && r.chance(i > 1 && deck[i] === deck[i - 2] ? 0.09 : 0.012)) plan[p.id] = t + r.range(0.3, 0.6);
          }
          ev('card', { i });
        }
        for (const id in plan) if (t >= plan[id]) { delete plan[id]; slap(id); }
      },
      pub: () => ({ i, item: deck[i], prev: deck[i - 1], shown, left: TOTAL - 1 - i, score, order, match: isMatch() }),
      view: (p) => ({ v: 'slap', k: 'slap', last: last[p.id], score: score[p.id] }),
      results: () => P.map((p) => ({ id: p.id, v: score[p.id], label: score[p.id] + ' pts' })),
      get matches() { return matches; },
    };
  },
};

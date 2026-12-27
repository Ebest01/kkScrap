// A pile of junk tumbles past. How many ducks was that?
import { ITEM_IDS } from '../parts.js';
import { clamp } from '../util.js';
export default {
  id: 'eyeball', name: 'EYEBALL IT', tag: 'HOW MANY WAS THAT?', color: 'sky', free: true,
  how: 'Junk rains down on the big screen. Count the right thing. Closest guess wins!',
  create({ P, r, now, ev }) {
    const OF = 3;
    let n = 0, stage, until, target, count, others, seed, guess, start, plan;
    const total = Object.fromEntries(P.map((p) => [p.id, 0]));
    let gain = {};
    const deal = () => {
      n++; stage = 'ask'; start = now(); until = now() + 2.6; guess = {}; gain = {}; seed = r.int(1, 1e9);
      const ids = r.shuffle(ITEM_IDS); target = ids[0];
      count = r.int(7 + n * 3, 14 + n * 8);
      others = ids.slice(1, 2 + n).map((id) => [id, r.int(6, 10 + n * 3)]);
      ev('ask');
    };
    const score = () => {
      stage = 'show'; until = now() + 5;
      for (const p of P) {
        const g = guess[p.id];
        gain[p.id] = g === undefined ? 0 : Math.round(clamp(100 - (Math.abs(g - count) / count) * 160, 0, 100)) + (g === count ? 50 : 0);
        total[p.id] += gain[p.id];
      }
      ev('count', { count });
    };
    deal();
    return {
      input(p, m) { if (stage === 'guess' && Number.isInteger(m.g)) { if (guess[p.id] === undefined) ev('picked', { id: p.id }); guess[p.id] = clamp(m.g, 0, 99); } },
      tick() {
        const t = now();
        if (stage === 'ask' && t >= until) { stage = 'rain'; start = t; until = t + 6.5; ev('rain'); }
        else if (stage === 'rain' && t >= until) {
          stage = 'guess'; until = t + 10; plan = {};
          for (const p of P) if (p.bot) plan[p.id] = { at: t + r.range(1.5, 7), g: Math.max(1, Math.round(count * (1 + r.gauss() * 0.24))) };
          ev('guess');
        } else if (stage === 'guess') {
          for (const id in plan) if (guess[id] === undefined && t > plan[id].at) { guess[id] = plan[id].g; ev('picked', { id }); }
          if (P.every((p) => guess[p.id] !== undefined || p.on === false)) until = Math.min(until, t + 0.6);
          if (t >= until) score();
        } else if (stage === 'show' && t >= until) { if (n < OF) deal(); else this.done = true; }
      },
      pub: () => ({ stage, n, of: OF, until, start, target, seed, total, gain, others, fall: stage === 'rain' || stage === 'show' ? count : 0, ready: Object.keys(guess), guess: stage === 'show' ? guess : null }),
      view: (p) => ({ v: 'count', k: 'eye' + n, stage, until, target, mine: guess[p.id], gain: stage === 'show' ? gain[p.id] : 0, count: stage === 'show' ? count : 0, total: total[p.id] }),
      results: () => P.map((p) => ({ id: p.id, v: total[p.id], label: total[p.id] + ' pts' })),
    };
  },
};

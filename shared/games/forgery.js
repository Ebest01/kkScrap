// See it for four seconds. Draw it from memory. Vote for the best fake.
import { ITEM_IDS } from '../parts.js';
import { cleanStrokes, botDoodle } from '../util.js';
export default {
  id: 'forgery', name: 'FORGERY', tag: 'FAKE IT TILL YOU MAKE IT', color: 'cream', free: false,
  how: 'Memorise the junk. Draw it from memory. Then vote for the best fake!',
  create({ P, r, now, ev }) {
    const item = r.pick(ITEM_IDS);
    let stage = 'look', until = now() + 5, art = {}, order = [], votes = {}, plan = {};
    const got = Object.fromEntries(P.map((p) => [p.id, 0]));
    const go = (s, d) => { stage = s; until = now() + d; ev(s); };
    return {
      input(p, m) {
        if (stage === 'draw' && m.art) { const a = cleanStrokes(m.art, 900); if (a.length) { if (!art[p.id]) ev('picked', { id: p.id }); art[p.id] = { s: a, fin: !!m.fin }; } }
        if (stage === 'vote' && order.includes(m.vote) && m.vote !== p.id) { if (!votes[p.id]) ev('picked', { id: p.id }); votes[p.id] = m.vote; }
      },
      tick() {
        const t = now();
        if (stage === 'look' && t >= until) go('draw', 30);
        else if (stage === 'draw') {
          if (P.every((p) => p.bot || p.on === false || art[p.id]?.fin)) until = Math.min(until, t + 0.4);
          if (t >= until) {
            for (const p of P) if (p.bot) art[p.id] = { s: botDoodle(r) };
            order = r.shuffle(Object.keys(art));
            if (order.length < 2) { this.done = true; return; }
            for (const p of P) if (p.bot) {
              // robots know they can't draw, so they mostly vote for people
              const all = order.filter((x) => x !== p.id), hum = all.filter((x) => !P.find((q) => q.id === x).bot);
              if (all.length) plan[p.id] = { at: t + r.range(2, 9), to: r.pick(hum.length && r.chance(0.6) ? hum : all) };
            }
            go('vote', 18);
          }
        } else if (stage === 'vote') {
          for (const id in plan) if (!votes[id] && t > plan[id].at) { votes[id] = plan[id].to; ev('picked', { id }); }
          if (P.every((p) => votes[p.id] || p.on === false)) until = Math.min(until, t + 0.5);
          if (t >= until) { for (const v of Object.values(votes)) got[v]++; go('show', 7); }
        } else if (stage === 'show' && t >= until) this.done = true;
      },
      pub: () => ({ stage, until, item: stage === 'draw' || stage === 'vote' ? null : item, art: stage === 'vote' || stage === 'show' ? order.map((id) => ({ id: stage === 'show' ? id : null, s: art[id].s, n: stage === 'show' ? got[id] : 0 })) : null, ready: stage === 'vote' ? Object.keys(votes) : Object.keys(art).filter((id) => art[id].fin), votes: stage === 'show' ? votes : null }),
      view: (p) => {
        if (stage === 'draw') return { v: 'draw', k: 'forge', until, title: 'DRAW IT FROM MEMORY', send: 'art', fin: !!art[p.id]?.fin };
        if (stage === 'vote') return { v: 'vote', k: 'vote', until, art: order.map((id, i) => ({ id, i, s: art[id].s })).filter((a) => a.id !== p.id), mine: votes[p.id] };
        return { v: 'wait', k: stage, big: stage === 'look' ? 'LOOK AT THE BIG SCREEN' : got[p.id] + (got[p.id] === 1 ? ' VOTE' : ' VOTES'), small: stage === 'look' ? 'Memorise that junk!' : '' };
      },
      results: () => P.map((p) => ({ id: p.id, v: got[p.id], label: got[p.id] + (got[p.id] === 1 ? ' vote' : ' votes') })),
    };
  },
};

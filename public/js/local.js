// A whole party inside one page: no server needed. Used for solo play and the front-page demo.
import { Room, LIMITS } from '/shared/room.js';
export function localRoom({ limits = LIMITS.pass, me, bots = 3, rounds = 3 }) {
  const tv = [], pad = [], room = new Room({ seed: (Math.random() * 2 ** 31) | 0, solo: true, limits, emit: (to, m) => { const c = JSON.parse(JSON.stringify(m)); if (to === 'tv') tv.forEach((f) => f(c)); else if (to === id) pad.forEach((f) => f(c)); } }); let id = null, last = performance.now(), alive = true;
  const go = () => { room.tvJoined(); id = 'p' + room.nextId; room.addPlayer(me); room.command({ cmd: 'rounds', n: rounds }); room.command({ cmd: 'bots', n: bots }); };
  const t = setInterval(() => { const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; if (alive && !document.hidden) room.tick(dt); }, 33);
  return { room, go, get id() { return id; }, tv: { on: (f) => tv.push(f), send: (m) => room.command(m) }, pad: { on: (f) => pad.push(f), send: (m) => room.input(id, JSON.parse(JSON.stringify(m))) }, stop() { alive = false; clearInterval(t); } };
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { Room, LIMITS } from '../shared/room.js';
import { GAMES, FREE, PASS, loaner } from '../shared/games/index.js';
import { drift } from '../shared/games/deadbeat.js';
import { potAt } from '../shared/games/crush.js';
import { rng, cleanStrokes, cleanName, rank } from '../shared/util.js';
import { stats, offer, PARTS } from '../shared/parts.js';
import { createArena } from '../shared/arena.js';

function party({ humans = 1, bots = 3, limits = LIMITS.pass, seed = 1, rounds = 3, ...o } = {}) {
  const log = [];
  const room = new Room({ seed, limits, emit: (to, m) => log.push([to, JSON.parse(JSON.stringify(m))]), ...o });
  room.tvJoined();
  for (let i = 0; i < humans; i++) room.addPlayer({ name: 'H' + i });
  room.command({ cmd: 'rounds', n: rounds });
  room.command({ cmd: 'bots', n: bots });
  return { room, log };
}
const run = (room, stop, max = 1500, each) => { let s = 0; while (!stop() && s < max) { room.tick(0.05); each?.(); s += 0.05; } assert.ok(stop(), 'stuck in ' + room.phase + ' ' + room.gameId); return s; };

test('whole nights finish for every party size, with idle humans', () => {
  for (const [humans, bots, limits, rounds] of [[1, 0, LIMITS.free, 3], [1, 1, LIMITS.free, 5], [2, 0, LIMITS.pass, 7], [3, 5, LIMITS.pass, 7], [8, 8, LIMITS.pass, 5], [12, 12, LIMITS.venue, 7]]) {
    const { room } = party({ humans, bots, limits, rounds, seed: humans * 31 + bots });
    room.command({ cmd: 'start' });
    const secs = run(room, () => room.phase === 'podium');
    assert.ok(room.players.length >= 2);
    assert.ok(room.players.every((p) => p.score > 0 && Object.keys(p.parts).length >= Math.min(3, rounds)));
    assert.ok(secs < 900, `night took ${secs}s`);
  }
});

test('every game ends, survives garbage input and returns one result per player', () => {
  for (const id of Object.keys(GAMES)) for (const n of [2, 3, 9, 24]) {
    let t = 0;
    const P = Array.from({ length: n }, (_, i) => ({ id: 'p' + i, bot: i > 0, on: true, parts: {} })), r = rng(n * 7);
    const g = GAMES[id].create({ P, r, now: () => t, ev() {}, stat() {} });
    const junk = [{}, { hold: 'x' }, { to: 5 }, { c: 99 }, { c: -1 }, { g: 1e9 }, { at: 'z' }, { a: null }, { art: [{ p: ['q'] }] }, { vote: 'p0' }, { num: 1.5 }, { slap: 1 }, { hold: true }, { hold: false }];
    while (!g.done && t < 200) { t += 0.05; g.tick(0.05); if (r.chance(0.2)) g.input(P[0], r.pick(junk)); JSON.stringify([g.pub(), g.view(P[0])]); }
    assert.ok(g.done, id + ' never ended');
    const res = g.results();
    assert.equal(res.length, n); assert.ok(res.every((x) => Number.isFinite(x.v) && x.label), id);
  }
});

test('crush: banking pays the pot, being greedy pays nothing', () => {
  let t = 0; const P = [{ id: 'a', on: true }, { id: 'b', on: true }];
  const g = GAMES.crush.create({ P, r: rng(3), now: () => t, ev() {}, stat() {} });
  g.input(P[0], { hold: true }); g.input(P[1], { hold: true });
  while (g.pub().stage === 'ready') { t += 0.05; g.tick(); }
  t += 1.5; g.tick(); g.input(P[0], { hold: false });
  while (g.pub().stage === 'press') { t += 0.05; g.tick(); }
  assert.equal(g.pub().total.a, potAt(1.5)); assert.equal(g.pub().total.b, 0); assert.equal(g.pub().hold.b.s, 'flat');
});

test('dibs: clashes get nothing, loners get the crate', () => {
  let t = 0; const P = ['a', 'b', 'c'].map((id) => ({ id, on: true }));
  const g = GAMES.dibs.create({ P, r: rng(5), now: () => t, ev() {}, stat() {} });
  const worth = g.pub().crates;
  g.input(P[0], { c: 0 }); g.input(P[1], { c: 0 }); g.input(P[2], { c: 1 });
  assert.equal(g.pub().pick, null, 'picks stay secret');
  for (let i = 0; i < 30; i++) { t += 0.05; g.tick(); }
  assert.deepEqual(g.pub().total, { a: 0, b: 0, c: worth[1] });
});

test('bomb: only the holder can throw, and it cannot be thrown at yourself', () => {
  let t = 0; const P = ['a', 'b', 'c'].map((id) => ({ id, on: true }));
  const g = GAMES.bomb.create({ P, r: rng(5), now: () => t, ev() {}, stat() {} });
  const at = () => g.pub().bombs[0].at, h = P.find((p) => p.id === at()), o = P.find((p) => p !== h);
  t = 1; g.input(o, { to: h.id }); g.input(h, { to: h.id }); assert.equal(at(), h.id);
  g.input(h, { to: o.id }); assert.equal(at(), o.id); assert.equal(g.pub().score[h.id], 12);
});

test('deadbeat: steady beats wobbly beats silent', () => {
  const s = Array.from({ length: 10 }, (_, i) => i * 500);
  assert.equal(drift(s, 500, 10), 0);
  assert.ok(drift(s.map((x, i) => x + (i % 2) * 60), 500, 10) > 20);
  assert.ok(drift(s.map((x) => x * 1.1), 500, 10) > 40);
  assert.equal(drift([], 500, 10), 999);
});

test('arena always produces one ordered winner list', () => {
  for (let k = 1; k <= 12; k++) {
    let t = 0; const n = 2 + k, P = Array.from({ length: n }, (_, i) => ({ id: 'p' + i, bot: i > 0, on: true, parts: i % 2 ? { hat: ['gnome', 2] } : { hat: ['duck', 3], legs: ['skates', 1] } }));
    const g = createArena({ P, r: rng(k), now: () => t, ev() {}, stat() {} });
    while (!g.done && t < 120) { t += 0.05; g.tick(0.05); for (const b of g.B) assert.ok(Number.isFinite(b.x + b.y + b.dmg)); }
    assert.ok(g.done); assert.equal(new Set(g.order()).size, n); assert.ok(t > 6);
  }
});

test('the game pauses when the big screen drops and resumes when it returns', () => {
  const { room } = party(); room.command({ cmd: 'start' }); room.tick(0.05);
  const t = room.t; room.tvLeft(); for (let i = 0; i < 50; i++) room.tick(0.05);
  assert.equal(room.t, t); assert.equal(room.view(room.humans[0]).big, 'BIG SCREEN LOST');
  room.tvJoined(); room.tick(0.05); assert.ok(room.t > t);
});

test('leaving, rejoining and late joining never wedge a night', () => {
  const { room } = party({ humans: 4, bots: 2, seed: 9, rounds: 5 }); const r = rng(4);
  room.command({ cmd: 'start' });
  run(room, () => room.phase === 'podium', 1500, () => {
    if (r.chance(0.01)) { const h = r.pick(room.humans); room.setOnline(h.id, !h.on); }
    if (r.chance(0.002) && room.humans.length > 2) room.remove(room.humans[0].id);
    if (r.chance(0.004)) room.addPlayer({ name: 'Late' });
  });
});

test('free rooms get the free games plus a daily loaner; pass rooms get everything', () => {
  const a = new Room({ emit() {}, limits: LIMITS.free, today: 0 });
  assert.deepEqual(a.playlist, [...FREE, loaner(0)]); assert.equal(a.limits.max, 8);
  const b = new Room({ emit() {}, limits: LIMITS.pass }); assert.equal(b.playlist.length, FREE.length + PASS.length);
  assert.equal(new Set(PASS.map((_, i) => loaner(i * 864e5))).size, PASS.length);
});

test('full rooms: people replace bots in the lobby, then the door shuts', () => {
  const { room } = party({ humans: 7, bots: 1, limits: LIMITS.free });
  assert.ok(room.addPlayer({ name: 'x' })); assert.equal(room.players.length, 8); assert.equal(room.addPlayer({ name: 'y' }), null);
});

test('only the first phone can start, and secrets stay off the big screen', () => {
  const { room, log } = party({ humans: 2, bots: 0 });
  room.input(room.humans[1].id, { cmd: 'start' }); assert.equal(room.phase, 'lobby');
  room.input(room.humans[0].id, { cmd: 'start' }); assert.equal(room.phase, 'intro');
  run(room, () => room.phase === 'podium');
  for (const [to, m] of log) if (to === 'tv' && m.s?.g?.stage === 'pick') assert.equal(m.s.g.pick, null);
});

test('hostile text and drawings are cleaned', () => {
  assert.ok(!/[<>\u202e]/.test(cleanName('<i>\u202ehey')));
  assert.equal([...cleanName('🤖'.repeat(40))].length, 12);
  assert.deepEqual(cleanStrokes('nope'), []);
  const big = cleanStrokes(Array(500).fill({ c: 99, w: 1e9, p: Array(5000).fill(1e9) }), 700);
  assert.ok(big.reduce((n, s) => n + s.p.length / 2, 0) <= 700); assert.ok(big[0].w <= 14 && big[0].p[0] === 100);
});

test('parts: tiers help, offers fill empty slots first, ranks tie fairly', () => {
  assert.ok(stats({ weapon: ['rollingpin', 3] }).a > stats({ weapon: ['rollingpin', 1] }).a);
  const o = offer({ weapon: ['vinyl', 1] }, 2, 3, rng(2)); assert.equal(o.length, 3); assert.ok(o.every(([id]) => PARTS[id].slot !== 'weapon'));
  assert.deepEqual(rank([{ id: 1, v: 5 }, { id: 2, v: 9 }, { id: 3, v: 5 }]).map((x) => x.place), [0, 1, 1]);
});

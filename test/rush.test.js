import test from 'node:test';
import assert from 'node:assert/strict';
import { createRush, replay, seedFor, validLog } from '../shared/rush.js';
/** Plays like a decent human: swing, let go on the way up, regrab at the top. `sloppy` adds reaction slop. */
export function autoplay(seed, sloppy = 0) {
  const s = createRush(seed), log = []; let hold = false, last = 0, wait = 0, z = 7; const rnd = () => ((z = (z * 48271) % 2147483647) / 2147483647);
  while (!s.dead) {
    let want = hold; const sp = Math.sqrt(s.vx ** 2 + s.vy ** 2);
    if (!s.node) want = !s.go || s.vy < 120; else if (s.vy / sp > 0.88 && s.tick - last > 6) want = false;
    if (want !== hold && wait-- <= 0) { log.push(s.tick - last); last = s.tick; hold = want; wait = Math.floor(rnd() * sloppy); }
    s.step(hold); s.ev.length = 0;
  }
  return { s, log };
}
test('rush: a recorded run replays to exactly the same score', () => {
  for (const day of ['2026-01-01', '2026-06-15', '2026-12-27']) { const { s, log } = autoplay(seedFor(day), 6); const r = replay(seedFor(day), log); assert.equal(r.score, s.score); assert.equal(r.tick, s.tick); assert.equal(r.x, s.x); }
});
test('rush: climbable by a decent player, deadly to a passive one, never endless', () => {
  let sum = 0; for (let k = 0; k < 20; k++) { const { s } = autoplay(k * 99 + 1, 8); sum += s.score; assert.ok(s.tick < 36000); } assert.ok(sum / 20 > 150, 'average ' + sum / 20);
  const s = replay(5, [10]); assert.ok(s.dead && s.score < 200); assert.ok(replay(5, [10, 5]).dead);
});
test('rush: junk logs are refused', () => { for (const l of [null, [], [-1], [1.5], ['1'], Array(7000).fill(1), [1e9]]) assert.equal(validLog(l), false); assert.ok(validLog([1, 2, 3])); });

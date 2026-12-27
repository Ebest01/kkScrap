import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHmac } from 'node:crypto';
import WebSocket from 'ws';
import { createServer } from '../server/index.js';
import { sign, verify, verifyStripe, PLANS } from '../server/license.js';
import { today, seedFor, replay } from '../shared/rush.js';

let app, base, port, fake, dir; const seen = [], sessions = {};
before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'kk-'));
  fake = http.createServer((q, r) => { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => { seen.push({ url: q.url, auth: q.headers.authorization, form: Object.fromEntries(new URLSearchParams(b)) }); r.setHeader('content-type', 'application/json'); if (q.method === 'POST') return r.end(JSON.stringify({ id: 'cs_new', url: 'https://checkout.example/x' })); const s = sessions[q.url.split('/').pop()]; r.statusCode = s ? 200 : 404; r.end(JSON.stringify(s || { error: { message: 'no such session' } })); }); });
  await new Promise((ok) => fake.listen(0, '127.0.0.1', ok));
  app = createServer({ dataDir: dir, env: { STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_API_BASE: 'http://127.0.0.1:' + fake.address().port, STRIPE_WEBHOOK_SECRET: 'whsec_t', ADMIN_KEY: 'letmein', PUBLIC_URL: 'https://kk.example' } });
  port = await app.listen(0, '127.0.0.1'); base = 'http://127.0.0.1:' + port;
});
after(async () => { await app.close(); fake.close(); rmSync(dir, { recursive: true, force: true }); });

const post = async (p, b, h = {}) => { const r = await fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: typeof b === 'string' ? b : JSON.stringify(b) }); return { status: r.status, ...(await r.json()) }; };
function sock(hello, origin) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { origin }), log = []; const waits = []; ws.on('message', (d) => { const m = JSON.parse(d); log.push(m); waits.slice().forEach((w) => { if (w.f(m)) { waits.splice(waits.indexOf(w), 1); w.ok(m); } }); }); ws.on('error', () => {}); if (hello) ws.on('open', () => ws.send(JSON.stringify(hello)));
  return { ws, log, send: (m) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)), until: (f, ms = 3000) => { const hit = log.findLast(f); if (hit) return Promise.resolve(hit); return new Promise((ok, no) => { waits.push({ f, ok }); setTimeout(() => no(new Error('timed out')), ms).unref(); }); }, next: (f, ms = 3000) => new Promise((ok, no) => { waits.push({ f, ok }); setTimeout(() => no(new Error('timed out')), ms).unref(); }), closed: new Promise((ok) => ws.on('close', ok)) };
}
const host = async (o) => { const tv = sock({ t: 'tv', ...o }), h = await tv.until((m) => m.t === 'host'); return { tv, ...h }; };

test('pages load, and nothing outside public/ and shared/ is served', async () => {
  for (const p of ['/', '/tv', '/play?room=ABCD', '/solo', '/rush', '/legal', '/js/tv.js', '/shared/room.js', '/vendor/qrcode.mjs', '/fonts/bungee.woff2', '/healthz']) assert.equal((await fetch(base + p)).status, 200, p);
  for (const p of ['/server/index.js', '/package.json', '/..%2fpackage.json', '/shared/..%2fserver/license.js', '/js', '/%00', '/data/license-secret', '/%E0%A4%A']) assert.ok([400, 404].includes((await fetch(base + p)).status), p);
});
test('a phone joins by code, plays, drops, and gets its own seat back', async () => {
  const { tv, code } = await host(); assert.match(code, /^[B-DF-HJ-NP-TV-XZ]{4}$/);
  const a = sock({ t: 'join', code: code.toLowerCase(), name: 'Nan' }), you = await a.until((m) => m.t === 'you'); await a.until((m) => m.t === 'v' && m.v.v === 'lobby');
  a.send({ cmd: 'start' }); await tv.until((m) => m.t === 's' && m.s.phase === 'intro'); assert.ok(tv.log.findLast((m) => m.t === 's').s.players.length >= 2, 'robots fill in');
  a.ws.close(); await tv.next((m) => m.t === 's' && m.s.players.some((p) => p.name === 'Nan' && !p.on));
  const b = sock({ t: 'join', code, name: 'Imposter', key: you.key }); assert.equal((await b.until((m) => m.t === 'you')).id, you.id); await tv.next((m) => m.t === 's' && m.s.players.some((p) => p.name === 'Nan' && p.on)); b.ws.close(); tv.ws.close();
});
test('the big screen can reload without losing the party; strangers cannot take it over', async () => {
  const a = await host(); a.tv.ws.close(); const b = await host({ code: a.code, key: a.key }); assert.equal(b.code, a.code); const c = await host({ code: a.code, key: 'nope' }); assert.notEqual(c.code, a.code); b.tv.ws.close(); c.tv.ws.close();
});
test('wrong codes, full rooms, foreign origins and garbage are handled', async () => {
  const x = sock({ t: 'join', code: 'AAAA' }); assert.match((await x.until((m) => m.t === 'no')).msg, /No party/); await x.closed;
  const evil = sock({ t: 'tv' }, 'https://evil.example'); await evil.closed; assert.equal(evil.log.length, 0);
  const { tv, code } = await host(), all = []; for (let i = 0; i < 8; i++) { const p = sock({ t: 'join', code, name: 'P' + i }); await p.until((m) => m.t === 'you'); all.push(p); } const nine = sock({ t: 'join', code, name: 'Nine' }); assert.match((await nine.until((m) => m.t === 'no')).msg, /full/);
  for (const g of ['{', 'null', '[]', '7', '{"cmd":{}}', '{"face":[{"p":[null]}]}', '{"name":{"a":1}}', '"x"']) { all[0].send(g); tv.send(g); } tv.send({ cmd: 'rounds', n: 7 }); await tv.until((m) => m.t === 's' && m.s.rounds === 7); assert.equal((await fetch(base + '/healthz')).status, 200); [tv, ...all].forEach((s) => s.ws.close());
});
test('passes: only signed, unexpired, unrevoked ones work', () => {
  const t = sign({ plan: 'night', id: 'a', exp: 2000 }, 'k'); assert.equal(verify(t, 'k', { now: 1000 }).plan, 'night'); assert.equal(verify(t, 'k', { now: 3000 }), null); assert.equal(verify(t, 'other', { now: 1000 }), null); assert.equal(verify(t, 'k', { now: 1000, revoked: new Set(['a']) }), null);
  const forged = Buffer.from('{"plan":"forever","id":"a","exp":0}').toString('base64url') + '.' + t.split('.')[1]; for (const bad of [forged, '', null, {}, 'a.b', '.', 'x'.repeat(5000)]) assert.equal(verify(bad, 'k', { now: 1 }), null);
});
test('buying: checkout, claim, play, refund', async () => {
  const c = await post('/api/checkout', { plan: 'forever' }); assert.equal(c.url, 'https://checkout.example/x'); const f = seen.at(-1); assert.equal(f.auth, 'Bearer sk_test_x'); assert.equal(f.form['line_items[0][price_data][unit_amount]'], String(PLANS.forever.cents)); assert.equal(f.form.success_url, 'https://kk.example/tv?sid={CHECKOUT_SESSION_ID}');
  assert.equal((await post('/api/checkout', { plan: 'constructor' })).status, 400); assert.equal((await post('/api/checkout', { plan: 'free' })).status, 400);
  const now = Math.floor(Date.now() / 1000); sessions.cs_unpaid12 = { id: 'cs_unpaid12', payment_status: 'unpaid', created: now, metadata: { plan: 'forever' } }; sessions.cs_paid1234 = { id: 'cs_paid1234', payment_status: 'paid', payment_intent: 'pi_1', created: now, metadata: { plan: 'forever' } }; sessions.cs_oldnight = { id: 'cs_oldnight', payment_status: 'paid', payment_intent: 'pi_2', created: now - 90000, metadata: { plan: 'night' } };
  assert.equal((await post('/api/claim', { sid: 'cs_unpaid12' })).status, 402); assert.equal((await post('/api/claim', { sid: 'cs_missing99' })).status, 502); assert.equal((await post('/api/claim', { sid: '../x' })).status, 400); assert.equal((await post('/api/claim', { sid: 'cs_oldnight' })).status, 410);
  const { token } = await post('/api/claim', { sid: 'cs_paid1234' }); assert.equal((await post('/api/pass', { token })).plan, 'forever');
  const h = await host({ pass: token }); const s = await h.tv.until((m) => m.t === 's' && m.s.plan === 'pass'); assert.equal(s.s.playlist.length, 9); assert.equal(s.s.max, 16);
  const more = [await host({ pass: token }), await host({ pass: token })], over = await host({ pass: token }); assert.match(over.passErr, /already running 3/);
  const ev = JSON.stringify({ type: 'charge.refunded', data: { object: { refunded: true, payment_intent: 'pi_1' } } }), t = Math.floor(Date.now() / 1000), sig = (k) => `t=${t},v1=${createHmac('sha256', k).update(`${t}.${ev}`).digest('hex')}`;
  assert.equal((await post('/api/stripe', ev, { 'stripe-signature': sig('wrong') })).status, 400); assert.equal((await post('/api/pass', { token })).status, 200); assert.equal((await post('/api/stripe', ev, { 'stripe-signature': sig('whsec_t') })).status, 200); assert.equal((await post('/api/pass', { token })).status, 404); assert.equal((await post('/api/claim', { sid: 'cs_paid1234' })).status, 402);
  assert.equal(verifyStripe('x', `t=${t - 9999},v1=00`, 'k'), false); [h, ...more, over].forEach((x) => x.tv.ws.close());
});
test('venue passes put a cleaned name on the big screen', async () => { const token = sign({ plan: 'venue', id: 'v', exp: Date.now() + 1e6 }, app.key), h = await host({ pass: token, venue: '<b>The Red Lion' }); const s = await h.tv.until((m) => m.t === 's' && m.s.plan === 'venue'); assert.equal(s.s.venue, 'bThe Red Lion'); assert.equal(s.s.max, 24); h.tv.ws.close(); });
test('rush scores come from the replay, not the sender', async () => {
  const day = today(), log = [10, 30, 20, 25], real = replay(seedFor(day), log).score; const r = await post('/api/rush', { day, log, pid: 'player-0001', name: 'Cheat', score: 999999 }); assert.equal(r.score, real); assert.equal(r.top[0].score, real); assert.deepEqual(r.ghost.log, log); assert.equal(r.rank, 1);
  assert.equal((await post('/api/rush', { day: '2020-01-01', log, pid: 'player-0001' })).status, 400); assert.equal((await post('/api/rush', { day, log: ['x'], pid: 'player-0001' })).status, 400); const g = await (await fetch(base + '/api/rush?pid=player-0001')).json(); assert.equal(g.of, 1); assert.ok(!JSON.stringify(g.top).includes('player-0001'), 'player ids stay private');
});
test('stats need the admin key', async () => { assert.equal((await fetch(base + '/api/stats')).status, 404); assert.equal((await fetch(base + '/api/stats?key=letmeim')).status, 404); const s = await (await fetch(base + '/api/stats?key=letmein')).json(); assert.equal(s.sold, 1); assert.ok(Object.values(s.days)[0].rooms > 0); });

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname, normalize } from 'node:path';
import { randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { WebSocketServer } from 'ws';
import { Room, LIMITS } from '../shared/room.js';
import { cleanName } from '../shared/util.js';
import * as rush from '../shared/rush.js';
import * as lic from './license.js';
import { Store } from './store.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };
const PAGES = { '/': 'index.html', '/tv': 'tv.html', '/play': 'play.html', '/solo': 'solo.html', '/rush': 'rush.html', '/legal': 'legal.html' };
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, no accidental words

export function lanAddress() {
  const all = Object.entries(networkInterfaces()).flatMap(([n, a]) => (a || []).filter((x) => x.family === 'IPv4' && !x.internal).map((x) => ({ n, ip: x.address })));
  const score = (x) => (/^(docker|br-|veth|vEthernet|tun|utun|tailscale)/i.test(x.n) ? 0 : 2) + (/^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))/.test(x.ip) ? 1 : 0);
  return all.sort((a, b) => score(b) - score(a))[0]?.ip || null;
}

export function createServer({ env = process.env, dataDir = env.DATA_DIR || join(ROOT, 'data') } = {}) {
  const store = new Store(dataDir), key = lic.secret(dataDir, env), revoked = new Set(store.d.revoked);
  const pay = env.STRIPE_SECRET_KEY ? lic.stripe(env.STRIPE_SECRET_KEY, env.STRIPE_API_BASE || undefined) : null, currency = (env.CURRENCY || 'usd').toLowerCase();
  const rooms = new Map(), MAX_ROOMS = +env.MAX_ROOMS || 400; let port = 0;
  const check = (t) => lic.verify(t, key, { revoked });

  /* ---------- rooms ---------- */
  function newRoom() {
    if (rooms.size >= MAX_ROOMS) return null; let code; do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(code));
    const R = { code, hostKey: randomUUID(), tvs: new Set(), phones: new Map(), keys: new Map(), empty: Date.now(), pass: null, last: performance.now() };
    R.room = new Room({ code, seed: randomInt(2 ** 31), emit: (to, m) => { const j = JSON.stringify(m); if (to === 'tv') for (const w of R.tvs) out(w, j, m.t === 'f'); else { const w = R.phones.get(to); if (w) out(w, j); } } });
    R.room.onStat = (k) => store.count('night_' + k); rooms.set(code, R); store.count('rooms'); return R;
  }
  const out = (ws, j, lossy) => { if (ws.readyState !== 1 || (lossy && ws.bufferedAmount > 65536)) return; if (ws.bufferedAmount > 4e6) return ws.terminate(); ws.send(j); };
  /** Returns why a pass could not be used, or null when it was applied. */
  function applyPass(R, token, name) {
    const d = check(token); if (!d) return 'That pass has expired or is not valid.'; const P = lic.PLANS[d.plan];
    if ([...rooms.values()].filter((x) => x !== R && x.pass === d.id && x.tvs.size).length >= P.rooms) return `This pass is already running ${P.rooms} ${P.rooms === 1 ? 'party' : 'parties'}.`;
    R.pass = d.id; R.room.setLimits({ ...LIMITS[P.limits], name: P.limits === 'venue' ? [...String(name || '').replace(/[\p{C}<>]/gu, '')].slice(0, 28).join('') : '' }); return null;
  }
  const clock = setInterval(() => { const n = performance.now(); for (const R of rooms.values()) { const dt = Math.min(0.2, (n - R.last) / 1000), slow = R.room.phase === 'lobby' || !R.tvs.size; if (slow && dt < 0.12) continue; R.last = n; try { R.room.tick(dt); } catch (e) { console.error('room', R.code, R.room.phase, R.room.gameId, e); store.count('crash'); R.room.toLobby(); } } }, 40);
  const sweep = setInterval(() => { const n = Date.now(); for (const R of rooms.values()) { if (R.tvs.size || R.phones.size) R.empty = n; else if (n - R.empty > 10 * 60e3) rooms.delete(R.code); if (R.pass && revoked.has(R.pass)) { R.pass = null; if (R.room.phase === 'lobby') R.room.setLimits(LIMITS.free); } } for (const w of wss.clients) { if (w.quiet) { w.terminate(); continue; } w.quiet = true; w.ping(); } }, 15000);

  /* ---------- sockets ---------- */
  const wss = new WebSocketServer({ noServer: true, maxPayload: 48 * 1024 });
  const perIp = new Map();
  wss.on('connection', (ws, req) => {
    let R = null, pid = null, isTv = false, budget = 80, at = performance.now(); ws.on('pong', () => { ws.quiet = false; }); ws.on('error', () => {});
    const say = (m) => out(ws, JSON.stringify(m)), bye = (msg) => { say({ t: 'no', msg, fatal: true }); ws.close(); };
    const late = setTimeout(() => { if (!R) ws.close(); }, 10000);
    ws.on('message', (raw, bin) => {
      const n = performance.now(); budget = Math.min(80, budget + (n - at) * 0.045); at = n; if (--budget < 0) { if (budget < -400) ws.terminate(); return; }
      if (bin) return; let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object' || Array.isArray(m)) return; ws.quiet = false;
      if (!R) {
        if (m.t === 'tv') {
          R = rooms.get(String(m.code || '')); if (!R || R.hostKey !== m.key) R = newRoom(); if (!R) return bye('The yard is full right now. Try again in a few minutes.');
          isTv = true; R.tvs.add(ws); const passErr = m.pass && !R.pass ? applyPass(R, m.pass, m.venue) : null; say({ t: 'host', code: R.code, key: R.hostKey, passErr }); R.room.tvJoined();
        } else if (m.t === 'join') {
          const code = String(m.code || '').toUpperCase(); const f = rooms.get(code); if (!f) { say({ t: 'no', msg: `No party called ${code.replace(/[^A-Z]/g, '').slice(0, 4) || 'that'}. Check the big screen.`, fatal: true }); return ws.close(); }
          pid = typeof m.key === 'string' ? f.keys.get(m.key) : null; if (pid && !f.room.find(pid)) pid = null; let k = m.key;
          if (!pid) { const p = f.room.addPlayer({ name: m.name, face: m.face, title: m.title }); if (!p) return bye(f.room.limits.plan === 'free' ? 'This party is full (8 players). The host can open more seats with a Party Pass.' : 'This party is full.'); pid = p.id; k = randomUUID(); f.keys.set(k, pid); store.count('players'); }
          R = f; const old = R.phones.get(pid); R.phones.set(pid, ws); if (old && old !== ws) { out(old, JSON.stringify({ t: 'no', msg: 'You opened the game somewhere else.', fatal: true })); old.close(); } say({ t: 'you', key: k, id: pid, code }); R.room.setOnline(pid, true);
        } else return ws.close();
        clearTimeout(late); return;
      }
      if (isTv) { if (m.cmd === 'pass') { const e = applyPass(R, m.token, m.venue); say({ t: 'host', code: R.code, key: R.hostKey, passErr: e }); } else R.room.command(m); } else R.room.input(pid, m);
    });
    ws.on('close', () => {
      clearTimeout(late); const ip = req.ip, c = (perIp.get(ip) || 1) - 1; c ? perIp.set(ip, c) : perIp.delete(ip); if (!R) return;
      if (isTv) { R.tvs.delete(ws); R.room.tvLeft(); } else if (R.phones.get(pid) === ws) { R.phones.delete(pid); R.room.setOnline(pid, false); }
    });
  });

  /* ---------- http ---------- */
  const cache = new Map(), dev = env.NODE_ENV !== 'production';
  async function file(path) {
    if (!dev && cache.has(path)) return cache.get(path); const body = await readFile(path), type = TYPES[extname(path)] || 'application/octet-stream', f = { body, type, gz: /text|json|svg|javascript/.test(type) ? gzipSync(body) : null }; if (!dev) cache.set(path, f); return f;
  }
  const readBody = (req, max = 200e3) => new Promise((ok, no) => { let n = 0; const a = []; req.on('data', (c) => { n += c.length; if (n > max) { no(Object.assign(new Error('too big'), { status: 413 })); req.destroy(); } else a.push(c); }); req.on('end', () => ok(Buffer.concat(a).toString())); req.on('error', no); });
  const json = (res, code, o) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
  const originOf = (req) => env.PUBLIC_URL?.replace(/\/$/, '') || `${req.secure ? 'https' : 'http'}://${req.headers.host}`;
  const hits = new Map(); setInterval(() => hits.clear(), 60000).unref(); const limited = (req, k, max) => { const id = k + req.ip, c = (hits.get(id) || 0) + 1; hits.set(id, c); return c > max; };
  const trust = env.TRUST_PROXY === '1' || !!env.RENDER || !!env.FLY_APP_NAME || !!env.RAILWAY_ENVIRONMENT;
  const tag = (req) => { const f = trust && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim(); req.ip = f || req.socket.remoteAddress || '?'; req.secure = trust && req.headers['x-forwarded-proto'] === 'https'; };

  const api = {
    /** Where phones should go. A laptop on localhost needs its LAN address in the QR code. */
    'GET /api/config': (req) => { const host = req.headers.host || '', local = /^(localhost|127\.|\[::1\])/.test(host), ip = lanAddress(); return { join: env.PUBLIC_URL?.replace(/\/$/, '') || (local && ip ? `http://${ip}:${port}` : originOf(req)), plans: Object.fromEntries(Object.entries(lic.PLANS).map(([k, p]) => [k, { name: p.name, cents: p.cents, blurb: p.blurb }])), currency, store: !!pay, support: env.SUPPORT_EMAIL || '' }; },
    'POST /api/checkout': async (req, b) => { if (!pay) return [503, { error: 'The shop is not open on this server yet.' }]; if (!lic.PLANS[b.plan]) return [400, { error: 'Unknown pass.' }]; if (limited(req, 'co', 10)) return [429, { error: 'Slow down a little.' }]; store.count('checkout_' + b.plan); const s = await pay.checkout(b.plan, originOf(req), currency); return { url: s.url }; },
    /** After payment: swap a paid Checkout session for a signed pass. Safe to repeat. */
    'POST /api/claim': async (req, b) => {
      if (!pay || !/^cs_[\w]{8,200}$/.test(b.sid || '')) return [400, { error: 'That receipt does not look right.' }]; if (limited(req, 'cl', 20)) return [429, { error: 'Slow down a little.' }]; const s = await pay.session(b.sid), plan = s.metadata?.plan, P = lic.PLANS[plan];
      if (!P || s.payment_status !== 'paid' && s.payment_status !== 'no_payment_required') return [402, { error: 'The payment has not gone through yet. Refresh in a moment.' }];
      const id = s.payment_intent || s.id; if (revoked.has(id)) return [402, { error: 'That payment was refunded.' }]; const exp = P.hours ? s.created * 1000 + P.hours * 36e5 : 0; if (exp && exp < Date.now()) return [410, { error: 'That pass has run out.' }];
      if (!store.d.claimed[id]) { store.d.claimed[id] = 1; store.count('sold_' + plan); } return { token: lic.sign({ plan, id, exp }, key), plan, exp };
    },
    'POST /api/pass': (req, b) => { if (limited(req, 'ps', 30)) return [429, { error: 'Slow down a little.' }]; const d = check(b.token); return d ? { plan: d.plan, exp: d.exp, name: lic.PLANS[d.plan].name } : [404, { error: 'That pass has expired or is not valid.' }]; },
    'GET /api/rush': (req, b, q) => { const day = rush.today(); return { day, ...store.rushTop(day, String(q.get('pid') || '')) }; },
    /** Scores are never taken on trust: the server replays the run and keeps its own answer. */
    'POST /api/rush': (req, b) => {
      if (limited(req, 'rs', 20)) return [429, { error: 'Slow down a little.' }]; const day = String(b.day || ''); if (day !== rush.today() && day !== rush.today(Date.now() - 36e5)) return [400, { error: 'That day is over.' }]; if (!rush.validLog(b.log) || !/^[\w-]{8,40}$/.test(b.pid || '')) return [400, { error: 'Bad run.' }];
      const r = rush.replay(rush.seedFor(day), b.log); store.count('rush'); return { day, score: r.score, ...store.rushAdd(day, { pid: b.pid, name: cleanName(b.name), score: r.score, log: b.log }) };
    },
    'GET /api/stats': (req, b, q) => { const k = env.ADMIN_KEY || '', g = q.get('key') || ''; if (!k || k.length !== g.length || !timingSafeEqual(Buffer.from(k), Buffer.from(g))) return [404, {}]; return { live: { rooms: rooms.size, players: [...rooms.values()].reduce((n, r) => n + r.phones.size, 0) }, sold: Object.keys(store.d.claimed).length, days: store.d.stats }; },
    'GET /healthz': () => ({ ok: true, rooms: rooms.size }),
  };
  const HEAD = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ws: wss:; frame-ancestors 'self'; base-uri 'none'" };
  const server = http.createServer(async (req, res) => {
    tag(req); for (const k in HEAD) res.setHeader(k, HEAD[k]);
    try {
      const u = new URL(req.url, 'http://x');
      if (u.pathname === '/api/stripe' && req.method === 'POST') {
        const raw = await readBody(req, 1e6); if (!env.STRIPE_WEBHOOK_SECRET || !lic.verifyStripe(raw, req.headers['stripe-signature'], env.STRIPE_WEBHOOK_SECRET)) return json(res, 400, { error: 'bad signature' });
        const e = JSON.parse(raw), o = e.data?.object; if ((e.type === 'charge.refunded' && o?.refunded) || e.type === 'charge.dispute.created') { const id = o.payment_intent; if (id && !revoked.has(id)) { revoked.add(id); store.d.revoked.push(id); store.count('refunds'); } } return json(res, 200, { received: true });
      }
      const h = api[`${req.method} ${u.pathname}`];
      if (h) { let b = {}; if (req.method === 'POST') { try { b = JSON.parse(await readBody(req)) || {}; } catch (e) { return json(res, e.status || 400, { error: 'Bad request.' }); } } const r = await h(req, b, u.searchParams); return Array.isArray(r) ? json(res, ...r) : json(res, 200, r); }
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Nope.' });
      const p = normalize(decodeURIComponent(u.pathname)); let path = PAGES[p] ? join(ROOT, 'public', PAGES[p]) : p.startsWith('/shared/') ? join(ROOT, p) : join(ROOT, 'public', p);
      if (p.includes('..') || p.includes('\0') || !extname(path) || !existsSync(path)) { res.writeHead(404, { 'content-type': TYPES['.html'] }); return res.end((await file(join(ROOT, 'public/404.html'))).body); }
      const f = await file(path), gz = f.gz && /gzip/.test(req.headers['accept-encoding'] || ''); if (PAGES[p]) store.count('page' + (p === '/' ? '_home' : p.replace('/', '_')));
      res.writeHead(200, { 'content-type': f.type, 'cache-control': dev || PAGES[p] ? 'no-cache' : /woff2|png/.test(path) ? 'public, max-age=604800' : 'public, max-age=300', ...(gz && { 'content-encoding': 'gzip', vary: 'accept-encoding' }) }); res.end(req.method === 'HEAD' ? undefined : gz ? f.gz : f.body);
    } catch (e) { if (e instanceof URIError) return json(res, 400, { error: 'Bad request.' }); console.error(req.method, req.url.split('?')[0], e.message); if (!res.headersSent) json(res, /^stripe/.test(e.message) ? 502 : 500, { error: 'Something fell off. Try again.' }); }
  });
  server.on('upgrade', (req, sock, headD) => {
    tag(req); const o = req.headers.origin; let ok = req.url === '/ws'; if (o) { try { const h = new URL(o).host; ok &&= h === req.headers.host || (env.PUBLIC_URL && h === new URL(env.PUBLIC_URL).host); } catch { ok = false; } }
    const c = perIp.get(req.ip) || 0; if (!ok || c > 80) { sock.write('HTTP/1.1 403 Forbidden\r\n\r\n'); return sock.destroy(); } perIp.set(req.ip, c + 1); wss.handleUpgrade(req, sock, headD, (ws) => wss.emit('connection', ws, req));
  });
  return {
    server, rooms, store, key,
    listen: (p, host) => new Promise((ok, no) => { server.once('error', no); server.listen(p, host, () => { port = server.address().port; ok(port); }); }),
    close: () => new Promise((ok) => { clearInterval(clock); clearInterval(sweep); store.flush(); for (const w of wss.clients) w.terminate(); server.close(ok); server.closeAllConnections?.(); }),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const app = createServer(), port = await app.listen(+process.env.PORT || 3000, '0.0.0.0'), ip = lanAddress();
  console.log(`\n  KKSCRAP is open.\n\n  Big screen:  http://localhost:${port}/tv\n  Phones join: http://${ip || 'localhost'}:${port}/play  (same Wi-Fi)\n`);
  if (process.env.DEV_PASS === '1') console.log(`  Dev pass:    http://localhost:${port}/tv?pass=${lic.sign({ plan: 'venue', id: 'dev', exp: Date.now() + 864e5 }, app.key)}\n`);
  if (!process.env.STRIPE_SECRET_KEY) console.log('  Shop closed: set STRIPE_SECRET_KEY to sell passes (see docs/BUSINESS.md).\n');
  const stop = async () => { await app.close(); process.exit(0); }; process.on('SIGTERM', stop); process.on('SIGINT', stop);
}

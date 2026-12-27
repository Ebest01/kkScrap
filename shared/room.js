// One party. Pure state machine: feed it ticks and inputs, it emits messages.
// Runs on the Node server for real parties and inside the page for solo play.
import { rng, cleanName, cleanStrokes, randomFace, randomGraffiti, rank, clamp } from './util.js';
import { GAMES, FREE, loaner } from './games/index.js';
import { offer, PARTS } from './parts.js';
import { createArena } from './arena.js';

export const COLORS = ['#ff4326', '#2f9bff', '#ffc800', '#12b57a', '#ff7ab8', '#8b5cff', '#ff8a1f', '#16c7c7', '#b6d61a', '#c9803f', '#f04fd8', '#5670ff', '#e8b48a', '#7ee0a1', '#b3bdc9', '#a3203a'];
const BOT_NAMES = ['Gran Torque', 'Bolt Midler', 'Sir Dents', 'Wrench Tim', 'Rusty Nail', 'Clunk Ada', 'Oily Ollie', 'Lugnut Lou', 'Dame Spanner', 'Toastina', 'Fuse Lee', 'Cog Vader', 'Tin Tina', 'Mr Sprocket', 'Axle Rose', 'Nana Bot'];
const TIME = { intro: 6, result: 6.5, parts: 12, vandal: 16, assemble: 7 };
export const LIMITS = {
  free: { plan: 'free', max: 8, games: FREE },
  pass: { plan: 'pass', max: 16, games: Object.keys(GAMES) },
  venue: { plan: 'venue', max: 24, games: Object.keys(GAMES) },
};

export class Room {
  /** emit(to, msg): `to` is 'tv' or a player id. */
  constructor({ code = 'SOLO', seed = Date.now(), emit, limits = LIMITS.free, solo = false, today = Date.now() }) {
    Object.assign(this, { code, emit, solo, today });
    this.r = rng(seed);
    this.t = 0; this.phase = 'lobby'; this.until = 0; this.round = 0;
    this.players = []; this.nextId = 1; this.tvs = 0;
    this.opts = { rounds: 5, bots: 0 };
    this.game = null; this.gameId = null; this.last = null; this.dirty = true;
    this.sent = {}; this.nights = 0; this.stats = {}; this.onStat = () => {};
    this.setLimits(limits);
  }
  setLimits(l) {
    this.limits = l; this.venue = l.name || '';
    this.playlist = l.plan === 'free' ? [...FREE, loaner(this.today)] : l.games.slice();
    this.off = new Set(); this.dirty = true;
  }
  get humans() { return this.players.filter((p) => !p.bot); }
  get vip() { return this.humans.find((p) => p.on); }
  find(id) { return this.players.find((p) => p.id === id); }
  ev(e, d = {}) { this.dirty = true; this.emit('tv', { t: 'ev', e, ...d }); const p = d.id && this.find(d.id); if (p && !p.bot) this.emit(p.id, { t: 'ev', e, ...d }); }
  stat(id, k, n = 1) { const s = (this.stats[id] ??= {}); s[k] = (s[k] || 0) + n; }

  /* ---------- people ---------- */
  addPlayer({ name, face, title, bot = false }) {
    if (this.players.length >= this.limits.max) {
      // a real person always beats a robot to a seat, in the lobby
      const b = !bot && this.phase === 'lobby' && this.players.findLast((p) => p.bot);
      if (!b) return null;
      this.remove(b.id); this.opts.bots = this.players.filter((p) => p.bot).length;
    }
    const used = new Set(this.players.map((p) => p.color));
    const color = COLORS.find((c) => !used.has(c)) ?? COLORS[this.nextId % COLORS.length];
    let nm = cleanName(name), k = 2;
    while (this.players.some((p) => p.name.toLowerCase() === nm.toLowerCase())) nm = [...cleanName(name)].slice(0, 10).join('') + ' ' + k++;
    const f = cleanStrokes(face, 700);
    const p = { id: 'p' + this.nextId++, name: nm, title: cleanTitle(title), face: f.length ? f : randomFace(this.r), graf: [], color, bot, on: true, score: 0, parts: {} };
    this.players.push(p); this.dirty = true;
    this.shareFace(p);
    if (!bot) { for (const q of this.players) this.emit(p.id, faceMsg(q)); }
    this.ev('join', { who: p.id });
    return p;
  }
  shareFace(p) { const m = faceMsg(p); this.emit('tv', m); for (const h of this.humans) this.emit(h.id, m); }
  remove(id) {
    const p = this.find(id); if (!p) return;
    p.on = false; this.dropFromGame(p);
    this.players = this.players.filter((x) => x !== p); delete this.sent[id]; this.dirty = true;
  }
  /** Phone went to sleep or lost signal: keep the seat. */
  setOnline(id, on) {
    const p = this.find(id); if (!p) return;
    p.on = on; this.dirty = true;
    if (on) { this.sent[id] = null; for (const q of this.players) this.emit(id, faceMsg(q)); } else this.dropFromGame(p);
  }
  /** People who joined after a game began are spectators until the next one. */
  playing(p) { return !!this.game && this.cast.has(p.id); }
  dropFromGame(p) { if (this.playing(p)) this.game.drop?.(p); }
  tvJoined() { this.tvs++; this.sent.tv = null; this.dirty = true; for (const p of this.players) this.emit('tv', faceMsg(p)); }
  tvLeft() { this.tvs = Math.max(0, this.tvs - 1); this.dirty = true; }
  syncBots() {
    const bots = () => this.players.filter((p) => p.bot);
    const want = clamp(this.opts.bots, 0, this.limits.max - this.humans.length);
    while (bots().length > want) this.remove(bots().pop().id);
    while (bots().length < want) {
      const free = BOT_NAMES.filter((n) => !this.players.some((p) => p.name === n));
      if (!this.addPlayer({ name: this.r.pick(free.length ? free : BOT_NAMES), bot: true })) break;
    }
  }

  /* ---------- commands from the big screen (or the first phone) ---------- */
  command(m) {
    this.dirty = true;
    switch (m.cmd) {
      case 'start': if (this.phase === 'lobby' || this.phase === 'podium') this.start(); break;
      case 'rounds': if (this.phase === 'lobby' && [3, 5, 7].includes(m.n)) this.opts.rounds = m.n; break;
      case 'bots': if (this.phase === 'lobby' && Number.isInteger(m.n)) { this.opts.bots = clamp(m.n, 0, this.limits.max - this.humans.length); this.syncBots(); } break;
      case 'game': if (this.phase === 'lobby' && this.playlist.includes(m.id)) { if (this.off.has(m.id)) this.off.delete(m.id); else if (this.playlist.length - this.off.size > 1) this.off.add(m.id); } break;
      case 'kick': { const p = this.find(m.id); if (p) { this.emit(p.id, { t: 'kicked' }); if (p.bot) this.opts.bots = Math.max(0, this.opts.bots - 1); this.remove(p.id); } break; }
      case 'skip': if (!['lobby', 'podium', 'play', 'arena'].includes(this.phase)) this.until = this.t; break;
      case 'lobby': this.toLobby(); break;
    }
  }
  toLobby() {
    this.phase = 'lobby'; this.game = null; this.gameId = null; this.round = 0;
    this.players = this.players.filter((p) => p.on);
    for (const p of this.players) this.reset(p);
  }
  reset(p) { p.score = 0; p.parts = {}; if (p.graf.length) { p.graf = []; this.shareFace(p); } }
  start() {
    this.players = this.players.filter((p) => p.on);
    if (!this.humans.length) return;
    if (this.players.length < 2) { this.opts.bots = Math.max(this.opts.bots, 3); this.syncBots(); }
    for (const p of this.players) this.reset(p);
    this.stats = {}; this.round = 0; this.bag = []; this.nights++; this.vandal = null;
    this.onStat('start');
    this.nextRound();
  }
  go(phase, secs) { this.phase = phase; this.until = this.t + secs; this.ev('phase', { phase }); }
  ctx(P) { this.cast = new Set(P.map((p) => p.id)); return { P, r: this.r, now: () => this.t, ev: (e, d) => this.ev(e, d), stat: (id, k, n) => this.stat(id, k, n) }; }

  nextRound() {
    this.round++;
    if (!this.bag.length) {
      let b = this.r.shuffle(this.playlist.filter((g) => !this.off.has(g)));
      // ease people in with something you can explain in five words, and never repeat back to back
      const easy = b.findIndex((g) => ['crush', 'dibs', 'bomb'].includes(g));
      if (this.round === 1 && easy > 0) [b[0], b[easy]] = [b[easy], b[0]];
      if (b.length > 1 && b[0] === this.gameId) b.push(b.shift());
      this.bag = b;
    }
    this.gameId = this.bag.shift(); this.game = null;
    this.go('intro', TIME.intro);
  }
  endGame() {
    const rows = rank(this.game.results().filter((x) => this.find(x.id)));
    const n = rows.length, mul = this.round === this.opts.rounds ? 2 : 1;
    for (const x of rows) {
      const p = this.find(x.id);
      x.win = Math.max(10, Math.round((100 * (1 - x.place / n)) / 5) * 5) * mul;
      x.from = p.score; p.score += x.win; x.to = p.score;
    }
    this.last = { rows, mul, game: this.gameId }; this.game = null;
    this.onStat('round');
    this.go('result', TIME.result);
  }
  startParts() {
    this.offers = {};
    const rows = this.last.rows, n = rows.length;
    for (const x of rows) {
      const p = this.find(x.id); if (!p) continue;
      const tier = x.place === 0 || x.place < n / 3 ? 3 : x.place < (n * 2) / 3 ? 2 : 1;
      this.offers[p.id] = { cards: offer(p.parts, tier, x.place === 0 ? 3 : 2, this.r), got: null, at: this.t + this.r.range(1.5, 5) };
    }
    this.go('parts', TIME.parts);
  }
  takePart(id, i) {
    const o = this.offers[id], p = this.find(id);
    if (!o || !p || o.got !== null || !o.cards[i]) return;
    o.got = i; const [part, tier] = o.cards[i];
    p.parts[slotOf(part)] = [part, tier];
    this.ev('bolt', { id, part });
  }
  startVandal() {
    const o = rank(this.players.map((p) => ({ id: p.id, v: p.score }))).map((x) => this.find(x.id));
    const victim = o[0];
    const vandal = o.slice(1).reverse().find((p) => !p.bot && p.on) || o[o.length - 1];
    this.vandal = { by: vandal.id, on: victim.id, fin: false, at: this.t + 5 };
    this.stat(vandal.id, 'vandal');
    this.go('vandal', TIME.vandal);
  }
  afterParts() {
    if (this.round === Math.ceil(this.opts.rounds / 2) && this.players.length > 1 && this.round < this.opts.rounds) return this.startVandal();
    this.afterVandal();
  }
  afterVandal() { if (this.round >= this.opts.rounds) this.go('assemble', TIME.assemble); else this.nextRound(); }
  startArena() {
    this.game = createArena(this.ctx(this.players.slice()));
    this.gameId = 'arena'; this.phase = 'arena'; this.until = 0; this.ev('phase', { phase: 'arena' });
  }
  endArena() {
    const order = this.game.order().filter((id) => this.find(id)), kos = this.game.kos(), n = order.length;
    const rows = order.map((id, i) => {
      const p = this.find(id), win = Math.round((250 * (1 - i / n)) / 5) * 5 + (kos[id] || 0) * 25;
      const x = { id, place: i, ko: kos[id] || 0, win, from: p.score }; p.score += win; x.to = p.score; return x;
    });
    this.last = { rows, game: 'arena', awards: this.awards() }; this.game = null;
    this.onStat('finish');
    this.go('podium', 0);
  }
  awards() {
    const A = [['ko', 'WRECKING BALL', 'KOs'], ['boomed', 'BOMB MAGNET', 'blown up'], ['crushed', 'GREEDY GUTS', 'crushed'], ['clashed', 'GREAT MINDS', 'crate clashes'], ['misslap', 'ITCHY PALMS', 'bad slaps'], ['jammed', 'BUTTERFINGERS', 'jammed safes'], ['vandal', 'STREET ARTIST', 'crime spree']];
    const out = [], used = new Set();
    for (const [k, title, unit] of A) {
      const b = this.players.filter((p) => !used.has(p.id) && this.stats[p.id]?.[k]).sort((x, y) => this.stats[y.id][k] - this.stats[x.id][k])[0];
      if (b) { used.add(b.id); out.push({ id: b.id, title, txt: this.stats[b.id][k] + ' ' + unit }); }
      if (out.length === 3) break;
    }
    return out;
  }

  /* ---------- input from a phone ---------- */
  input(id, m) {
    const p = this.find(id); if (!p || !m) return;
    if (m.cmd) { if (p === this.vip && ['start', 'skip', 'lobby'].includes(m.cmd)) this.command({ cmd: m.cmd }); return; }
    this.dirty = true;
    if (m.face && this.phase === 'lobby') { const f = cleanStrokes(m.face, 700); if (f.length) { p.face = f; this.shareFace(p); } return; }
    if (m.name && this.phase === 'lobby') { p.name = cleanName(m.name); return; }
    if (this.paused) return;
    if (this.phase === 'play' || this.phase === 'arena') { if (!this.game.done && this.playing(p)) this.game.input(p, m); } else if (this.phase === 'parts' && Number.isInteger(m.part)) this.takePart(id, m.part);
    else if (this.phase === 'vandal' && this.vandal.by === id && m.graf) {
      const v = this.find(this.vandal.on);
      if (v && !this.vandal.fin) { v.graf = cleanStrokes(m.graf, 260); this.shareFace(v); if (m.fin) { this.vandal.fin = true; this.until = Math.min(this.until, this.t + 2.5); } }
    }
  }

  /* ---------- time ---------- */
  get paused() { return !this.solo && this.tvs === 0 && this.phase !== 'lobby'; }
  tick(dt) {
    if (!this.paused) { this.t += dt; this.step(dt); }
    this.flush();
  }
  step(dt) {
    const over = this.t >= this.until;
    switch (this.phase) {
      case 'intro':
        if (over) { this.game = GAMES[this.gameId].create(this.ctx(this.players.slice())); this.phase = 'play'; this.until = 0; this.ev('phase', { phase: 'play' }); }
        break;
      case 'play': this.game.tick(dt); if (this.game.done) this.endGame(); break;
      case 'result': if (over) this.startParts(); break;
      case 'parts':
        for (const p of this.players) { const o = this.offers[p.id]; if (o && o.got === null && (over || (p.bot && this.t > o.at))) this.takePart(p.id, p.bot ? this.r.int(0, o.cards.length - 1) : 0); }
        if (this.players.every((p) => !this.offers[p.id] || this.offers[p.id].got !== null)) this.until = Math.min(this.until, this.t + 1.8);
        if (over) this.afterParts();
        break;
      case 'vandal': {
        const v = this.find(this.vandal.on), b = this.find(this.vandal.by);
        if (v && b?.bot && !this.vandal.fin && this.t > this.vandal.at) { v.graf = randomGraffiti(this.r); this.vandal.fin = true; this.shareFace(v); this.ev('spray'); this.until = this.t + 4; }
        if (over || !v || !b) this.afterVandal();
        break;
      }
      case 'assemble': if (over) this.startArena(); break;
      case 'arena':
        this.game.tick(dt);
        if (this.game.done) this.endArena();
        else this.emit('tv', { t: 'f', now: this.t, f: this.game.frame() });
        break;
    }
  }
  pub() {
    const s = {
      phase: this.phase, code: this.code, paused: this.paused, until: this.until, round: this.round, rounds: this.opts.rounds, bots: this.opts.bots,
      plan: this.limits.plan, venue: this.venue, max: this.limits.max, gameId: this.gameId, solo: this.solo, nights: this.nights,
      players: this.players.map((p) => ({ id: p.id, name: p.name, title: p.title, color: p.color, bot: p.bot, on: p.on, score: p.score, parts: p.parts })),
    };
    if (this.phase === 'lobby') { s.playlist = this.playlist; s.off = [...this.off]; }
    if (this.game) s.g = this.game.pub();
    if (this.phase === 'result' || this.phase === 'podium') s.last = this.last;
    if (this.phase === 'parts') s.offers = Object.fromEntries(Object.entries(this.offers).map(([k, o]) => [k, { cards: o.cards, got: o.got }]));
    if (this.phase === 'vandal') s.vandal = this.vandal;
    return s;
  }
  view(p) {
    const host = p === this.vip;
    const wait = (big, small = '', k = this.phase) => ({ v: 'wait', k, big, small, skip: host });
    if (this.paused) return wait('BIG SCREEN LOST', 'The game is paused until it comes back');
    switch (this.phase) {
      case 'lobby': return { v: 'lobby', k: 'lobby', host, n: this.players.length };
      case 'intro': return { v: 'intro', k: 'intro' + this.round, id: this.gameId, skip: host };
      case 'play': return this.playing(p) ? this.game.view(p) : wait('YOU ARE IN NEXT', 'Hang tight, joining from the next round');
      case 'arena': return this.game.view(p);
      case 'result': { const x = this.last.rows.find((q) => q.id === p.id); return x ? { v: 'rank', k: 'rank' + this.round, place: x.place, of: this.last.rows.length, win: x.win, label: x.label, skip: host } : wait('WELCOME!', 'You play from the next round'); }
      case 'parts': { const o = this.offers[p.id]; return o ? { v: 'parts', k: 'parts' + this.round, cards: o.cards, got: o.got, until: this.until, place: this.last.rows.find((q) => q.id === p.id).place } : wait('YOU ARE IN NEXT'); }
      case 'vandal':
        if (this.vandal.by === p.id) return this.vandal.fin ? wait('BEAUTIFUL.', 'Act natural.', 'vdone') : { v: 'draw', k: 'vandal', until: this.until, title: 'REVENGE! SCRIBBLE ON ' + (this.find(this.vandal.on)?.name || '').toUpperCase(), send: 'graf', on: this.vandal.on, live: true };
        return this.vandal.on === p.id ? wait('OH NO.', 'Someone found a marker pen') : wait('REVENGE TIME', 'Last place gets a marker pen');
      case 'assemble': return wait('GET READY TO RUMBLE', 'Pull back on your phone to launch your bot', 'asm');
      case 'podium': { const o = rank(this.players.map((q) => ({ id: q.id, v: q.score }))), x = o.find((q) => q.id === p.id); return { v: 'podium', k: 'pod' + this.nights, place: x.place, of: o.length, score: p.score, host, night: this.nights }; }
    }
    return wait('');
  }
  flush() {
    if (!this.dirty && this._paused === this.paused) return;
    this.dirty = false; this._paused = this.paused;
    this.push('tv', this.pub(), 's');
    for (const p of this.players) if (!p.bot && p.on) this.push(p.id, { ...this.view(p), me: p.id, roster: this.players.map((q) => [q.id, q.name, q.color, q.on ? 1 : 0]), parts: p.parts }, 'v');
  }
  push(to, body, t) {
    const j = JSON.stringify(body);
    if (this.sent[to] === j) return;
    this.sent[to] = j; this.emit(to, { t, now: this.t, [t]: body });
  }
}
const slotOf = (id) => PARTS[id].slot;
const cleanTitle = (s) => (typeof s === 'string' ? s.replace(/[^\p{L}\p{N} '.-]/gu, '').slice(0, 24) : '');
const faceMsg = (p) => ({ t: 'face', id: p.id, face: p.face, graf: p.graf });

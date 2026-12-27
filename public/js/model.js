// Client-side copy of the room: merges snapshots, keeps faces, estimates room time.
export class Model {
  constructor() { this.s = null; this.v = null; this.faces = {}; this.P = new Map(); this.off = null; this.frames = []; }
  sync(now) {
    const o = now - performance.now() / 1000;
    // the largest offset seen came with the least network delay; let it relax slowly in case clocks drift
    if (this.off === null || o > this.off || this.off - o > 1.5) this.off = o; else this.off += (o - this.off) * 0.002;
  }
  get T() { return this.frozen ?? performance.now() / 1000 + (this.off ?? 0); }
  p(id) { return this.P.get(id); }
  get list() { return [...this.P.values()]; }
  /** Returns the message type after merging it. */
  take(m) {
    if (m.now !== undefined) this.sync(m.now);
    if (m.t === 's') {
      if (m.s.paused) this.frozen = m.now; else if (this.frozen !== undefined) { this.frozen = undefined; this.off = m.now - performance.now() / 1000; }
      this.s = m.s; this.roster(m.s.players);
    } else if (m.t === 'v') { this.v = m.v; this.roster(m.v.roster.map(([id, name, color, on]) => ({ id, name, color, on: !!on }))); if (this.P.get(m.v.me)) this.P.get(m.v.me).parts = m.v.parts; } else if (m.t === 'face') { const f = this.faces[m.id]; this.faces[m.id] = { face: m.face, graf: m.graf, v: (f?.v || 0) + 1 }; const p = this.P.get(m.id); if (p) p.faceRef = this.faces[m.id]; } else if (m.t === 'f') { this.frames.push({ now: m.now, ...m.f }); if (this.frames.length > 12) this.frames.shift(); }
    return m.t;
  }
  roster(rows) {
    const seen = new Set();
    for (const r of rows) { seen.add(r.id); const p = this.P.get(r.id) || {}; Object.assign(p, r); p.faceRef = this.faces[r.id]; this.P.set(r.id, p); }
    for (const id of this.P.keys()) if (!seen.has(id)) this.P.delete(id);
  }
}

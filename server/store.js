// Tiny JSON file store for the daily leaderboard, usage counters and pass records.
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
export class Store {
  constructor(dir) { this.dir = dir; this.file = join(dir, 'store.json'); mkdirSync(dir, { recursive: true }); try { this.d = JSON.parse(readFileSync(this.file, 'utf8')); } catch { this.d = {}; } this.d.rush ??= {}; this.d.stats ??= {}; this.d.claimed ??= {}; this.d.revoked ??= []; }
  save() { this.dirty = true; if (this.timer) return; this.timer = setTimeout(() => this.flush(), 2000); this.timer.unref?.(); }
  flush() { clearTimeout(this.timer); this.timer = null; if (!this.dirty) return; this.dirty = false; try { writeFileSync(this.file + '.tmp', JSON.stringify(this.d)); renameSync(this.file + '.tmp', this.file); } catch (e) { console.error('store:', e.message); } }
  count(k, n = 1) { const day = new Date().toISOString().slice(0, 10), s = (this.d.stats[day] ??= {}); s[k] = (s[k] || 0) + n; this.save(); }
  rushAdd(day, row) {
    const t = (this.d.rush[day] ??= []), i = t.findIndex((x) => x.pid === row.pid); if (i >= 0) { if (t[i].score >= row.score) return this.rushTop(day, row.pid); t.splice(i, 1); }
    t.push(row); t.sort((a, b) => b.score - a.score); t.length = Math.min(t.length, 500); for (const x of t.slice(1)) delete x.log; // only the leader's replay is raced against
    for (const k of Object.keys(this.d.rush).sort().slice(0, -8)) delete this.d.rush[k]; this.save(); return this.rushTop(day, row.pid);
  }
  rushTop(day, pid) { const t = this.d.rush[day] || [], i = t.findIndex((x) => x.pid === pid); return { top: t.slice(0, 5).map((x) => ({ name: x.name, score: x.score, me: x.pid === pid })), rank: i < 0 ? null : i + 1, of: t.length, ghost: t[0]?.log ? { name: t[0].name, score: t[0].score, log: t[0].log } : null }; }
}

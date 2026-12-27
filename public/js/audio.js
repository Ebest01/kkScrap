// All sound is synthesised: no files, no licences.
let ac, master, music, noiseBuf, muted = false, seq = null;
try { muted = localStorage.kk_mute === '1'; } catch {}
export const isMuted = () => muted;
export function setMuted(m) { muted = m; try { localStorage.kk_mute = m ? '1' : '0'; } catch {} if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.02); }
/** Must be called from a tap or key press at least once. */
export function unlock() {
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); const comp = ac.createDynamicsCompressor(); master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(comp).connect(ac.destination);
    music = ac.createGain(); music.gain.value = 0.3; music.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
}
export const ready = () => !!ac && ac.state === 'running';
export const time = () => ac?.currentTime ?? 0;
function tone(f, d, { type = 'square', v = 0.2, to, at = 0, out = master, a = 0.004 } = {}) {
  if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
  o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.03);
}
function noise(d, { v = 0.3, f = 1200, q = 0.8, type = 'bandpass', to, at = 0, out = master } = {}) {
  if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); b.Q.value = q;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + d + 0.03);
}
const arp = (n, step, o) => n.forEach((f, i) => tone(f, o?.d || 0.14, { ...o, at: i * step }));
export const sfx = {
  tick: () => tone(1500, 0.03, { v: 0.09 }),
  tap: () => { tone(320, 0.07, { type: 'triangle', v: 0.35, to: 150 }); },
  pop: () => tone(420, 0.1, { type: 'sine', v: 0.35, to: 900 }),
  pick: () => arp([520, 780], 0.05, { v: 0.12 }),
  join: () => arp([392, 523, 659, 784], 0.06, { v: 0.14 }),
  bank: () => arp([880, 1175, 1760], 0.05, { v: 0.13, type: 'square' }),
  good: () => arp([659, 880, 1319], 0.06, { v: 0.15 }),
  bad: () => { tone(180, 0.3, { type: 'sawtooth', v: 0.2, to: 80 }); tone(190, 0.3, { type: 'square', v: 0.1, to: 70 }); },
  slam: () => { tone(120, 0.55, { type: 'sine', v: 0.95, to: 32 }); noise(0.35, { v: 0.8, f: 900, to: 120, type: 'lowpass' }); arp([1870, 2411, 3127], 0.01, { type: 'triangle', v: 0.1, d: 0.6 }); },
  boom: () => { noise(1, { v: 1, f: 2600, to: 70, type: 'lowpass' }); tone(95, 0.9, { type: 'sine', v: 0.95, to: 24 }); },
  whoosh: () => noise(0.3, { v: 0.35, f: 500, to: 2600, q: 1.5 }),
  hit: (p = 0.5) => { tone(210, 0.12, { type: 'triangle', v: 0.25 + p * 0.5, to: 70 }); noise(0.09, { v: 0.2 + p * 0.45, f: 2600 }); if (p > 0.5) tone(1900, 0.25, { type: 'triangle', v: 0.1 }); },
  fall: () => tone(900, 0.8, { type: 'triangle', v: 0.3, to: 90 }),
  spray: () => noise(0.35, { v: 0.2, f: 5200, q: 0.5 }),
  bolt: () => { for (let i = 0; i < 4; i++) noise(0.05, { v: 0.3, f: 3200, at: i * 0.07 }); tone(1100, 0.3, { type: 'triangle', v: 0.14, at: 0.3 }); },
  drum: (acc) => { tone(acc ? 190 : 150, 0.16, { type: 'sine', v: 0.95, to: 45 }); noise(0.05, { v: acc ? 0.5 : 0.25, f: 3400 }); },
  fanfare: () => { [[523, 0], [523, 0.13], [523, 0.26], [698, 0.4], [880, 0.68], [784, 0.88], [1047, 1.06]].forEach(([f, at]) => { tone(f, 0.3, { v: 0.15, at }); tone(f / 2, 0.3, { type: 'sawtooth', v: 0.08, at }); }); },
  sting: () => { [262, 330, 392, 523].forEach((f) => tone(f, 0.5, { type: 'sawtooth', v: 0.07 })); noise(0.25, { v: 0.2, f: 6000 }); },
  click: (hot = 0) => { noise(0.02, { v: 0.2 + hot * 0.4, f: 2200 + hot * 1500 }); if (hot > 0.9) tone(110, 0.12, { type: 'sine', v: 0.8, to: 60 }); },
  climb: (k) => tone(200 * 2 ** (k * 1.6), 0.06, { v: 0.05 }),
};

/* A 16-step junk band: bass, clanky lead, hats made of tin cans. */
const N = (n) => 440 * 2 ** ((n - 69) / 12);
const SONGS = {
  lobby: { bpm: 112, bass: [36, 0, 0, 36, 0, 0, 43, 0, 41, 0, 0, 41, 0, 43, 0, 46], lead: [[72, 0, 0, 75, 0, 77, 0, 0, 79, 0, 77, 0, 75, 0, 72, 0], [0, 0, 70, 0, 72, 0, 0, 0, 0, 0, 67, 0, 70, 0, 72, 0]] },
  play: { bpm: 138, bass: [33, 0, 33, 0, 36, 0, 33, 0, 40, 0, 33, 0, 38, 0, 36, 0], lead: [[69, 0, 0, 69, 0, 0, 72, 0, 0, 74, 0, 0, 76, 0, 74, 0], [0, 76, 0, 0, 74, 0, 0, 72, 0, 0, 69, 0, 67, 0, 69, 0]] },
  arena: { bpm: 156, bass: [31, 31, 0, 31, 0, 31, 34, 0, 31, 31, 0, 31, 36, 0, 34, 0], lead: [[67, 0, 70, 0, 72, 0, 73, 72, 0, 70, 0, 67, 0, 0, 65, 0], [79, 0, 0, 77, 0, 0, 74, 0, 73, 0, 72, 0, 70, 0, 67, 0]] },
};
export function song(name) {
  if (seq?.name === name) return; if (seq) clearInterval(seq.id); seq = null; if (!name || !ac) return;
  const S = SONGS[name], st = 15 / S.bpm; let i = 0, next = ac.currentTime + 0.05;
  const id = setInterval(() => {
    if (document.hidden) { next = ac.currentTime + 0.05; return; }
    while (next < ac.currentTime + 0.14) {
      const at = Math.max(0, next - ac.currentTime), k = i % 16, bar = (i >> 4) % 4, o = { out: music, at };
      if (S.bass[k]) tone(N(S.bass[k]), st * 1.7, { type: 'sawtooth', v: 0.34, ...o });
      if (k % 8 === 0) tone(130, 0.14, { type: 'sine', v: 0.95, to: 42, ...o });
      if (k % 8 === 4) noise(0.12, { v: 0.45, f: 1900, ...o });
      if (k % 2 === 0) noise(0.03, { v: k % 4 === 2 ? 0.34 : 0.15, f: 8200, ...o });
      const n = bar !== 3 || k > 7 ? S.lead[bar % 2][k] : 0; if (n) { tone(N(n), 0.13, { v: 0.12, ...o }); tone(N(n) * 2.01, 0.07, { type: 'triangle', v: 0.09, ...o }); }
      i++; next += st;
    }
  }, 40);
  seq = { name, id };
}

/* Haptics. iPhones ignore navigator.vibrate, so every buzz is paired with a sound and a visual kick. */
export function buzz(p) { try { return !!navigator.vibrate?.(p); } catch { return false; } }

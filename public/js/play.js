import { connect } from './net.js';
import { mountPad } from './pad.js';
import { doorway } from './doorway.js';
import { unlock } from './audio.js';
const app = document.getElementById('app'), q = new URLSearchParams(location.search), room = (q.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4), K = (c) => 'kk_seat_' + c, seat = { get: (c) => { try { return localStorage[K(c)]; } catch { return null; } }, set: (c, v) => { try { v ? (localStorage[K(c)] = v) : localStorage.removeItem(K(c)); } catch {} } };
function door(error = '') { doorway(app, { code: room, askCode: room.length !== 4 || !!error, error, go: join }); }
function join(who, code) {
  app.className = ''; app.removeAttribute('style'); app.innerHTML = ''; app.style.cssText = 'position:fixed;inset:0'; const box = document.createElement('div'); app.append(box); let pad = null, joined = false;
  const link = connect(() => ({ t: 'join', code, key: seat.get(code), ...who })); const quit = (msg) => { link.close(); pad?.destroy(); door(msg); }; const lost = document.createElement('div'); lost.className = 'err'; lost.style.cssText = 'position:fixed;left:50%;bottom:20px;translate:-50% 0;z-index:9'; lost.textContent = 'Reconnecting...'; lost.hidden = true; app.append(lost); link.onState((up) => { lost.hidden = up; });
  pad = mountPad(box, link, { onLeave: () => { if (confirm('Leave this party?')) { seat.set(code, null); quit(''); } } }); box.style.height = '100%';
  link.on((m) => { if (m.t === 'you') { joined = true; seat.set(code, m.key); history.replaceState(null, '', '/play?room=' + code); } if (m.t === 'no') { if (!joined) seat.set(code, null); quit(m.msg); } if (m.t === 'kicked') { seat.set(code, null); quit('The host needed your seat.'); } });
  const stay = async () => { if (!document.hidden) await navigator.wakeLock?.request('screen'); }; stay().catch(() => {}); document.addEventListener('visibilitychange', () => stay().catch(() => {})); addEventListener('pointerdown', unlock, { once: true });
}
// refreshed mid-game: go straight back to the same seat
if (room.length === 4 && seat.get(room)) { const { load } = await import('./me.js'); const m = load(); m.name ? join({ name: m.name, face: m.face }, room) : door(); } else door();

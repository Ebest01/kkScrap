import { localRoom } from './local.js';
import { mountStage } from './stage.js';
import { mountPad } from './pad.js';
import { doorway } from './doorway.js';
import { FREE, loaner } from '/shared/games/index.js';
import { LIMITS } from '/shared/room.js';
import { unlock, song } from './audio.js';
export function startSolo(app, { limits = { ...LIMITS.free, games: [...FREE, loaner()] }, home = () => { location.href = '/'; }, canShare = true } = {}) {
  const begin = (who) => {
    app.className = 'solo'; app.innerHTML = ''; const a = document.createElement('div'), b = document.createElement('div'); app.append(a, b); const L = localRoom({ me: who, bots: 3, rounds: 3, limits }); const st = mountStage(a, L.tv); const pad = mountPad(b, L.pad, { solo: true, canShare, onLeave: () => { L.stop(); st.destroy(); pad.destroy(); song(null); home(); } }); L.go(); unlock(); L.room.command({ cmd: 'start' });
    const chk = setInterval(() => { if (L.room.phase === 'lobby') { L.room.command({ cmd: 'bots', n: 2 + Math.floor(Math.random() * 5) }); L.room.command({ cmd: 'start' }); } if (!a.isConnected) clearInterval(chk); }, 300);
  };
  doorway(app, { label: 'FIGHT THE ROBOTS', go: begin });
}
const app = document.getElementById('app'); if (app && location.pathname === '/solo') startSolo(app);

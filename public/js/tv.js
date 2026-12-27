import qrcode from '/vendor/qrcode.mjs';
import { GAMES } from '/shared/games/index.js';
import { connect } from './net.js';
import { mountStage } from './stage.js';
import { headSprite, canvas } from './art.js';
import { unlock, song, isMuted, setMuted, sfx, ready } from './audio.js';
import { openShop, passToken, claimFromUrl } from './shop.js';

const $ = (s) => document.querySelector(s), get = (k) => { try { return sessionStorage[k]; } catch { return null; } }, set = (k, v) => { try { sessionStorage[k] = v; } catch {} };
await claimFromUrl();
const cfg = await fetch('/api/config').then((r) => r.json()).catch(() => ({ join: location.origin }));
const link = connect(() => ({ t: 'tv', code: get('kk_code'), key: get('kk_host'), pass: passToken(), venue: localStorage.kk_venue }));
const stage = mountStage($('.screen'), link), cmd = (c, o) => { unlock(); link.send({ cmd: c, ...o }); };
let noticed = false;
const applyPass = () => link.send({ cmd: 'pass', token: passToken(), venue: localStorage.kk_venue });
const shop = (why) => openShop(cfg, { why, onPass: applyPass });

link.on((m) => {
  if (m.t === 'no') { document.body.innerHTML = ''; const d = document.createElement('main'); d.className = 'join'; d.style.justifyContent = 'center'; d.innerHTML = '<h1></h1><a class="btn t" href="/tv">TRY AGAIN</a>'; d.firstChild.textContent = m.msg; document.body.append(d); return; }
  if (m.t !== 'host') return; set('kk_code', m.code); set('kk_host', m.key); if (m.passErr && !noticed) { noticed = true; shop(m.passErr); }
  const url = `${cfg.join}/play?room=${m.code}`, q = qrcode(0, 'M'); q.addData(url); q.make(); $('#qr').innerHTML = q.createSvgTag({ cellSize: 8, margin: 8, scalable: true }); $('#url').textContent = 'or go to ' + cfg.join.replace(/^https?:\/\//, '') + '/play'; $('#code').textContent = m.code; $('#mini').textContent = 'JOIN: ' + m.code;
});
const seats = new Map();
stage.on((m, M) => {
  const s = M.s; if (!s) return; const lob = s.phase === 'lobby'; $('.lobby').hidden = !lob; $('.podbar').hidden = s.phase !== 'podium'; $('#mini').hidden = lob || s.phase === 'podium'; $('#skip').hidden = !['intro', 'result', 'parts', 'vandal', 'assemble'].includes(s.phase);
  const free = s.plan === 'free'; $('#pass').hidden = $('#pass2').hidden = !free; if (!lob) return;
  if (m.t === 's' || m.t === 'face') {
    const live = new Set(); for (const p of s.players) { live.add(p.id); let e = seats.get(p.id); const P = M.p(p.id); if (!e) { e = document.createElement('button'); e.className = 'seat'; e.append(canvas(300, 270), document.createElement('span')); e.onclick = () => cmd('kick', { id: p.id }); seats.set(p.id, e); $('#seats').append(e); } e.classList.toggle('off', !p.on); e.ariaLabel = 'Remove ' + p.name; e.lastChild.textContent = p.name; const h = headSprite(P); if (e._h !== h) { e._h = h; const g = e.firstChild.getContext('2d'); g.clearRect(0, 0, 300, 270); g.drawImage(h, 0, 0); } }
    for (const [id, e] of seats) if (!live.has(id)) { e.remove(); seats.delete(id); }
  }
  if (m.t !== 's') return; document.querySelectorAll('[data-r]').forEach((b) => b.classList.toggle('on', +b.dataset.r === s.rounds)); $('#bots').textContent = s.bots;
  const people = s.players.filter((p) => !p.bot).length; $('#start').disabled = !people; $('#start').textContent = people ? 'START THE GAME' : 'WAITING FOR A PHONE';
  $('#games').innerHTML = ''; for (const id in GAMES) { const b = document.createElement('button'), has = s.playlist.includes(id); b.textContent = GAMES[id].name + (has ? (free && !GAMES[id].free ? ': FREE TODAY' : '') : ' +'); b.className = has ? (s.off.includes(id) ? 'off' : '') : 'lock'; b.title = GAMES[id].how; if (has) b.ariaPressed = !s.off.includes(id); b.onclick = () => (has ? cmd('game', { id }) : shop('')); $('#games').append(b); }
  if (s.venue) $('.ticket h2').textContent = s.venue.toUpperCase();
});
$('#start').onclick = () => { cmd('start'); song('play'); }; $('#again').onclick = () => cmd('start'); $('#tolobby').onclick = () => cmd('lobby'); $('#skip').onclick = () => cmd('skip'); $('#pass').onclick = $('#pass2').onclick = () => shop('');
document.querySelectorAll('[data-r]').forEach((b) => { b.onclick = () => { cmd('rounds', { n: +b.dataset.r }); sfx.tap(); }; });
$('#less').onclick = () => cmd('bots', { n: Math.max(0, +$('#bots').textContent - 1) }); $('#more').onclick = () => cmd('bots', { n: +$('#bots').textContent + 1 });
const snd = () => { $('#snd').textContent = !ready() ? 'TAP FOR SOUND' : isMuted() ? 'SOUND OFF' : 'SOUND ON'; }; snd(); $('.corner').classList.add('show');
$('#snd').onclick = () => { const r = ready(); unlock(); if (r) setMuted(!isMuted()); setTimeout(snd, 60); }; $('#full').onclick = () => { unlock(); document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); };
const first = () => { unlock(); setTimeout(() => { snd(); $('.corner').classList.remove('show'); if (stage.M.s?.phase === 'lobby') song('lobby'); }, 80); removeEventListener('pointerdown', first); removeEventListener('keydown', first); }; addEventListener('pointerdown', first); addEventListener('keydown', first);
try { const stay = async () => { if (!document.hidden) await navigator.wakeLock?.request('screen'); }; stay().catch(() => {}); document.addEventListener('visibilitychange', () => stay().catch(() => {})); } catch {}

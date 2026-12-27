// Party Pass: the host pays once, every guest plays free. Guests never see this.
import { PASS, GAMES } from '/shared/games/index.js';
export const passToken = () => { try { return localStorage.kk_pass || ''; } catch { return ''; } };
const post = async (p, b) => { const r = await fetch(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something fell off. Try again.'); return j; };
let note = '', ok = false;
/** Handles ?sid= (back from Stripe) and ?pass= (a saved pass link), then tidies the address bar. */
export async function claimFromUrl() {
  const u = new URL(location.href), sid = u.searchParams.get('sid'), pass = u.searchParams.get('pass'); if (!sid && !pass) return;
  try { if (sid) { const r = await post('/api/claim', { sid }); localStorage.kk_pass = r.token; } else { await post('/api/pass', { token: pass }); localStorage.kk_pass = pass; } note = sid ? 'Thank you! Every game is open.' : 'Pass added to this screen.'; u.search = ''; ok = true; } catch (e) { note = e.message; if (pass) u.search = ''; } history.replaceState(null, '', u); setTimeout(() => openShop(null, { why: note, done: ok }), 600);
}
export function price(cents, cur = 'usd') { return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur.toUpperCase() }).format(cents / 100); }
export async function buy(plan, say) { try { say('Opening checkout...'); const { url } = await post('/api/checkout', { plan }); location.href = url; } catch (e) { say(e.message); } }
export const CARDS = [['night', 'TONIGHT', 'var(--sky)', 'One 24 hour party with everything open.'], ['forever', 'FOREVER', 'var(--yellow)', 'Pay once. Every game, every party, up to 16 players.'], ['venue', 'VENUE', 'var(--pink)', '31 days for pubs, schools and offices. 24 players, your name on the screen.']];
export function plansInto(el, cfg, say) {
  el.innerHTML = ''; for (const [id, title, bg, blurb] of CARDS) { const p = cfg.plans?.[id]; if (!p) continue; const d = document.createElement('div'); d.className = 'plan'; d.style.setProperty('--b', bg); d.innerHTML = '<h3></h3><div class="num"></div><p></p><button class="btn w">GET IT</button>'; d.children[0].textContent = title; d.children[1].textContent = price(p.cents, cfg.currency); d.children[2].textContent = blurb; d.children[3].disabled = !cfg.store; if (!cfg.store) d.children[3].textContent = 'OPENING SOON'; d.children[3].onclick = () => buy(id, say); el.append(d); }
}
export function openShop(cfg, { why = '', done = false, onPass } = {}) {
  const d = document.getElementById('shop'); if (!d) return; d.innerHTML = '<h2></h2><p id="why"></p><div class="plans"></div><div class="row" id="acts"></div><p class="msg" role="status"></p>'; const say = (t) => { d.querySelector('.msg').textContent = t; }, acts = d.querySelector('#acts');
  const b = (t, c, f) => { const x = document.createElement('button'); x.className = 'btn sm ' + c; x.textContent = t; x.onclick = () => f(x); acts.append(x); };
  if (done) {
    d.querySelector('h2').textContent = 'PASS READY'; d.querySelector('#why').textContent = why + ' Save your pass link somewhere safe: opening it on any screen brings your pass along.'; const v = document.createElement('input'); v.className = 'field'; v.style.fontSize = '18px'; v.maxLength = 28; v.placeholder = 'Venue name (Venue passes)'; v.setAttribute('aria-label', 'Venue name'); v.value = localStorage.kk_venue || ''; v.onchange = () => { localStorage.kk_venue = v.value.trim(); }; d.querySelector('.plans').replaceWith(v);
    b('COPY MY PASS LINK', 'y', async (x) => { const l = `${location.origin}/tv?pass=${passToken()}`; try { await navigator.clipboard.writeText(l); x.textContent = 'COPIED!'; } catch { say(l); } }); b('LET ME PLAY', 't', () => { d.close(); location.reload(); });
  } else {
    d.querySelector('h2').textContent = 'YOU PAY ONCE. GUESTS PLAY FREE.'; d.querySelector('#why').textContent = why || `Opens ${PASS.map((k) => GAMES[k].name).join(', ')} and up to 16 seats. The free games stay free.`; plansInto(d.querySelector('.plans'), cfg || {}, say);
    b('I HAVE A PASS LINK', 'w', async () => { const f = document.createElement('input'); f.className = 'field'; f.style.fontSize = '15px'; f.style.textTransform = 'none'; f.placeholder = 'Paste it here'; f.setAttribute('aria-label', 'Pass link'); f.onchange = async () => { const t = f.value.trim().split('pass=').pop(); try { const r = await post('/api/pass', { token: t }); localStorage.kk_pass = t; say(r.name + ' added.'); onPass?.(); setTimeout(() => d.close(), 900); } catch (e) { say(e.message); } }; acts.replaceWith(f); f.focus(); }); b('NOT NOW', 'w', () => d.close());
  }
  if (!d.open) d.showModal();
}

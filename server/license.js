// Passes are signed tokens, so there is no customer database to run, leak or lose.
import { createHmac, timingSafeEqual, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

// No prototype, so a plan called "constructor" is simply unknown.
export const PLANS = Object.assign(Object.create(null), {
  night: { name: 'Party Night', cents: 399, hours: 24, limits: 'pass', rooms: 1, blurb: '24 hours of every game, up to 16 players' },
  forever: { name: 'Forever Pass', cents: 1499, hours: 0, limits: 'pass', rooms: 3, blurb: 'Every game, up to 16 players, for good' },
  venue: { name: 'Venue Month', cents: 2900, hours: 24 * 31, limits: 'venue', rooms: 5, blurb: 'Up to 24 players with your venue name on the big screen, 31 days' },
});
export function secret(dir, env = process.env) {
  if (env.LICENSE_SECRET) return env.LICENSE_SECRET;
  const f = join(dir, 'license-secret');
  try { return readFileSync(f, 'utf8'); } catch { const s = randomBytes(32).toString('hex'); mkdirSync(dir, { recursive: true }); writeFileSync(f, s, { mode: 0o600 }); return s; }
}
const b64 = (s) => Buffer.from(s).toString('base64url');
const mac = (body, key) => createHmac('sha256', key).update(body).digest('base64url').slice(0, 32);
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
export function sign(data, key) { const body = b64(JSON.stringify(data)); return body + '.' + mac(body, key); }
/** Returns { plan, id, exp, name } or null. */
export function verify(token, key, { now = Date.now(), revoked = new Set() } = {}) {
  if (typeof token !== 'string' || token.length > 600) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig || !same(sig, mac(body, key))) return null;
  try { const d = JSON.parse(Buffer.from(body, 'base64url')); return PLANS[d.plan] && (!d.exp || d.exp > now) && !revoked.has(d.id) ? d : null; } catch { return null; }
}
export function verifyStripe(raw, header, key, now = Date.now()) {
  const parts = String(header || '').split(',').map((x) => x.split('=')); const t = parts.find((p) => p[0] === 't')?.[1];
  if (!t || Math.abs(now / 1000 - t) > 300) return false;
  const want = createHmac('sha256', key).update(`${t}.${raw}`).digest('hex');
  return parts.some((p) => p[0] === 'v1' && same(p[1], want));
}
/** The two Stripe calls we need, without the SDK. */
export function stripe(key, base = 'https://api.stripe.com') {
  const call = async (path, form) => { const r = await fetch(base + path, { method: form ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + key, ...(form && { 'content-type': 'application/x-www-form-urlencoded' }) }, body: form && new URLSearchParams(form), signal: AbortSignal.timeout(15000) }); const j = await r.json(); if (!r.ok) throw new Error('stripe: ' + (j.error?.message || r.status)); return j; };
  return {
    checkout: (plan, origin, currency) => { const p = PLANS[plan]; return call('/v1/checkout/sessions', { mode: 'payment', success_url: `${origin}/tv?sid={CHECKOUT_SESSION_ID}`, cancel_url: `${origin}/#pass`, 'line_items[0][quantity]': 1, 'line_items[0][price_data][currency]': currency, 'line_items[0][price_data][unit_amount]': p.cents, 'line_items[0][price_data][product_data][name]': `KKSCRAP ${p.name}`, 'line_items[0][price_data][product_data][description]': p.blurb, 'metadata[plan]': plan, allow_promotion_codes: 'true' }); },
    session: (id) => call('/v1/checkout/sessions/' + encodeURIComponent(id)),
  };
}

# Making money with KKSCRAP

**No code can guarantee $1,000 a month.** The game and the shop are built. What decides the income is how many people host a party. This page shows the numbers needed and the fastest routes to them.

## What is for sale

The host pays, guests never do. Every party shows the game to several new people, and each of them can host the next one.

| Pass | Price | You keep* | Needed for $1,000 a month |
| --- | --- | --- | --- |
| Party Night, 24 hours | $3.99 | about $3.57 | 281 sales |
| Forever Pass | $14.99 | about $14.26 | 71 sales |
| Venue Month, 31 days | $29.00 | about $27.86 | 36 venues |

*After Stripe's standard US card fee of 2.9% + 30 cents. Tax and hosting are extra. Check current rates for your country.

**A realistic mix:** 10 venues ($279) + 40 Forever ($570) + 45 Night ($161) = about $1,010 a month.

If 2% of new hosts buy a Forever or Night pass, those 85 sales need roughly 4,250 new hosts a month. If 5% buy, 1,700. The 2% and 5% are assumptions for planning, not measurements. Your real rate is on the stats page below after a few weeks.

**Venues are the shortcut.** Ten pubs, schools or offices bring in as much as about 20 Forever sales, and they can come back every month.

## Turn the shop on (about 30 minutes)

1. **Host it.** On [Render](https://render.com), choose New, Blueprint, and pick this repository. It reads `render.yaml`. Any host that runs Docker and supports WebSockets also works. Run exactly one instance, because parties live in memory.
2. **Add your domain** and set `PUBLIC_URL` to it.
3. **Stripe.** Create an account, copy the secret key into `STRIPE_SECRET_KEY`. Use the `sk_test_` key first and buy a pass with card `4242 4242 4242 4242`.
4. **Webhook.** In Stripe, add an endpoint at `https://your-domain/api/stripe` for `charge.refunded` and `charge.dispute.created`, and put its secret in `STRIPE_WEBHOOK_SECRET`. Refunded passes then stop working on their own.
5. Set `SUPPORT_EMAIL`, read `/legal` and adjust it for your country. It is a plain-language starting point, not legal advice. Stripe can add sales tax or VAT if you need it.
6. Switch to the `sk_live_` key.

Keep `LICENSE_SECRET` safe and never change it: it signs every pass you have sold.

Prices are in `server/license.js`.

## First 30 days

**Week 1: watch people play.** Host three parties with real friends and family. Fix whatever confuses them. Film the reactions, especially Hot Bomb and the graffiti round.

**Week 2: post the clips.** Short vertical videos of a grandparent winning are the advert. Post one a day. The bot posters players share from the end screen carry your address.

**Week 3: ten venues.** Walk into pubs, cafes, youth clubs and offices with a laptop. Run a free 20 minute game, then offer the first month free with a Stripe promotion code.

**Week 4: solo players.** Post the daily Magnet Rush where people share daily puzzles. The share text has no spoilers. Game portals such as CrazyGames and Poki pay a share of ad revenue and can use the solo game, but need their own SDK added first.

## Watch these numbers

`https://your-domain/api/stats?key=ADMIN_KEY` shows daily counts.

| Number | Means | If it is low |
| --- | --- | --- |
| `night_start` ÷ `rooms` | Lobbies that become parties | Joining is too hard, or guests are missing |
| `night_finish` ÷ `night_start` | Parties that reach the finale | Make 3 rounds the default |
| `players` ÷ `rooms` | Guests per party | This is your growth engine |
| `checkout_*` ÷ `night_finish` | Interest in passes | Improve the pitch or the price |
| `sold_*` ÷ `checkout_*` | Finished payments | Look for trouble at checkout |

## Next features that would earn

1. Seasonal junk and games (Halloween, Christmas, New Year), so Forever owners return and tell people.
2. Venue leaderboards across a month, so pub regulars come back weekly.
3. Themed question or drawing packs for schools and offices.

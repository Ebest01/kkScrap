# KKSCRAP

A junkyard party game for one big screen and everyone's phone. Draw your robot's face, win ridiculous household junk in one-thumb mini-games, bolt it on, then wreck each other on a shrinking plate.

![KKSCRAP](public/img/og.png)

## Play it now

```bash
npm install
```

```bash
npm start
```

Open `http://localhost:3000/tv` on a laptop or TV. Phones on the same Wi-Fi scan the QR code and are in. No app, no account.

| Page | What it is |
| --- | --- |
| `/tv` | The big screen: lobby, QR code, all the action |
| `/play?room=XXXX` | The phone controller |
| `/solo` | The same party against robots, on one device |
| `/rush` | Magnet Rush: one-thumb climber, new course daily, leaderboard and ghost |
| `/` | Front page with a live robot match and the pass shop |

`npm run dev` restarts on changes and prints a link that unlocks every game for testing.

## A night in the yard

1. **Join.** Scan, type a name, draw a face. That drawing is your robot for the night.
2. **Rounds** (3, 5 or 7). A mini-game, then everyone bolts on a part. Winners choose from better junk.
3. **Revenge.** Halfway through, whoever is losing gets a marker pen and the leader's face.
4. **Scrapyard Sumo.** Pull back on your phone, launch your bot, stay on the plate. Knocked-out players drop tyres on the survivors, so nobody sits out.

| Game | In five words or so | |
| --- | --- | --- |
| Crush | Hold for more, let go in time | Free |
| Hot Bomb | The bomb is on your phone | Free |
| Dibs | Pick the crate nobody else picks | Free |
| Slap! | Snap, with junk | Free |
| Eyeball It | How many ducks was that? | Free |
| Dead Beat | The drums stop, you don't | Pass |
| Rust Bucket | Scratch your screen, name the junk | Pass |
| Forgery | Draw it from memory, then vote | Pass |
| Safecracker | Feel for the click | Pass |

One Pass game is free for everybody each day.

## How it is built

Node, one dependency (`ws`), no build step, no framework. All art is drawn in code on canvas and all sound is synthesised, so there are no asset licences to worry about.

- `shared/` is the game itself: pure logic that runs on the server for parties and inside the page for solo play. `room.js` is the night, `games/` the mini-games, `arena.js` the finale, `rush.js` the climber.
- `server/` handles rooms over WebSocket, the leaderboard and pass sales.
- `public/js/stage.js` draws the big screen, `pad.js` is the phone, `art.js` holds every picture.

Phones reconnect to their own seat after a dropped signal, and the game pauses if the big screen disappears. Magnet Rush scores are replayed on the server, so a made-up score does not count.

**Vibration:** Android phones buzz through `navigator.vibrate`. iPhones do not support it in the browser, so every buzz is paired with a sound and a visual kick.

### Adding a mini-game

Copy a file in `shared/games/`, register it in `shared/games/index.js`, add a scene in `stage.js` and, if no existing view fits, a view in `pad.js`. Tests automatically play every registered game at 2 to 24 players with garbage input.

```bash
npm test
```

`node scripts/playtest.cjs http://localhost:3000 shots 3` plays a real party with one screen and three phones in Chromium (needs Playwright). `npm run build:demo` makes a single-file demo in `dist/`.

## Put it online and get paid

See [docs/BUSINESS.md](docs/BUSINESS.md) for hosting, Stripe setup and a plan for reaching $1,000 a month.

# Saunchiraiya Mandi

A market-town strategy game for 4 to 6 phones. The desert road from Rajasthan meets the Ganga plains of Awadh, and a golden sparrow on the clock tower sings only while the scales are true.

You play one of four trades: Kisan, Dukaandaar, Grahak or Mandi Maalik. Over six market days you grade, bid, haggle and build, then the Hisaab-kitaab night turns every grade chit over. The best score against your own trade's benchmark takes the season.

- 4, 5 or 6 players, roles dealt at random, bots for empty seats
- Everyone plays each phase at once: Khabar, Taiyaari, Boli, Bazaar, Kaam-kaaj, Hisaab
- 1, 3 or 6 market days (about 10, 30 or 60 minutes) at three paces
- Leave and rejoin with your name and a 4-digit PIN. If you are away, autopilot keeps your stall open, and after two days a bot takes the seat
- Practice mode runs the whole game in one browser against bots, with no server at all

## Rooms

- **Make a room**: the host picks 4, 5 or 6 players, a season length and a pace, and gets a 4-character code (letters and digits) to send on WhatsApp.
- **Open rooms**: every room still waiting for players is listed on the Play screen, so anyone can walk in. When there are none it says so.
- **Start**: friends join with the code, the invite link, or from the list. Nothing starts on its own. The host taps Start once every seat is taken (or seats bots first), and only then are the trades dealt at random.
- **50 rooms at a time.** The 4-character codes give about 920,000 combinations, so the cap is about load, not codes. A room stops holding a slot when its game ends, when the host closes it, or after 3 minutes with nobody in it.
- **Ending**: the host can close the room or end a running game for everyone at any time. The code is freed straight away for the next group. A majority of players can also vote to end.

## Rooms on the public link: the host's phone is the room

When no room server and no Claude database are around (for example a plain Vercel or GitHub Pages deploy with no Redis), the game hosts rooms on the host's own browser. `public/js/core/p2p.js` runs the same `rooms.js` code on the host's phone, keeps the room in its localStorage so a reload carries on, and friends' phones talk to it directly over WebRTC (PeerJS; its free public broker only introduces the phones). No database, no quota. The host keeps the game open until the season ends.

## Put it online on Vercel (free)

1. Open https://vercel.com/new/import?s=https://github.com/anishBan98/saunchiraiya-mandi and import the repo. Leave every build setting as it is: there is no build step.
2. In the new project, open **Storage**, choose **Upstash Redis** (free plan), create a database and connect it to the project. Vercel adds the `KV_REST_API_URL` and `KV_REST_API_TOKEN` variables for you.
3. Redeploy from **Deployments**. Open the site, tap **Create a room** and share the code or the WhatsApp link.

Without Redis the site still loads, but online rooms show a setup message and only practice mode works.

**Free-plan budget.** Each phone polls about once every 1.3 seconds while a game runs, and gets a tiny "nothing changed" reply most of the time. A 6-player, 60-minute game makes roughly 17,000 function calls and about 35,000 Redis commands. Vercel Hobby allows 1,000,000 calls a month and Upstash's free tier allows 500,000 commands a month, so you get about a dozen full games a month before you need a paid plan or a longer poll interval (`startPoll` in `public/js/app.js`).

## Run it locally

```
npm run dev        # http://localhost:3000, rooms kept in memory
npm test           # room flow: create, join, rejoin, PIN lock, bots, end vote
node scripts/test-engine.js   # 42 rule checks
node scripts/test-render.js   # renders every phase for every seat at 4, 5 and 6 players
npm run sim        # 20 bot-only seasons with role score averages
```

Node 18 or newer. No dependencies.

## How it is built

| Path | What it does |
| --- | --- |
| `public/js/core/engine.js` | The rules. A deterministic `Match` that survives a JSON round trip |
| `public/js/core/bots.js` | Cautious, balanced, sharp and autopilot players |
| `public/js/core/rooms.js` | Rooms, seats, PINs, phase clock and bot turns. The same code runs on Vercel and in the browser for practice |
| `public/js/core/store.js` | Upstash Redis over REST, with a memory fallback, plus the open-rooms index |
| `public/js/core/dbstore.js` | The same storage on the hosted game link's shared database, so rooms work there with no server |
| `api/game.js` | The single Vercel function |
| `public/js/data.js` | All numbers and content: produce, grades, fees, roads, events, benchmarks |
| `public/js/phases.js`, `app.js` | The phone client: every screen, drafts and actions |
| `public/js/art.js` | Hand-drawn SVG: faces, emblems, produce, the sparrow, the Ghanta Ghar, curtains |
| `public/js/sfx.js` | Every sound is synthesised live with Web Audio. There are no audio files |
| `public/js/landing.js` | The front page (ethos, story, trades, a market day, endings) and the Play screen with the open-rooms board |
| `public/js/guide.js`, `coach.js` | The "How to play" book, the "Abhi kya karein" coach and the in-game guide |

Fonts are Yatra One, Rozha One and Mukta (SIL Open Font License), self-hosted in `public/fonts`.

The wordmark in `public/img/wordmark.svg` is outlined lettering built from Rozha One and Yatra One, with a gilt sparrow in place of the dot on the i. The painted board, cast, tower, card backs and road stones come from the game's Canva art, cut out with rembg. Produce and interface icons are Microsoft Fluent Emoji 3D (MIT licence), some tinted gold.

The layout adapts to the screen: a single column on phones, a wider column on tablets, a table view with the live board and leaderboard beside the phase on laptops, and a slimmed-down HUD when a phone is held sideways.

## Balance notes

The values in `data.js` marked as tuned differ from Design v2.0. In a 20-season bot simulation, role averages land at about Grahak 106, Dukaandaar 95, Kisan 85 and Maalik 69. The Maalik bot is the weakest player, so human Maaliks will score higher, but the role still needs another tuning pass with real playtest data. See `TUNING.md`.

// The front of the game: a long, illustrated landing page (ethos, story, trades, a market day, the ending)
// and the Play hub (make a room, join with a code, open rooms, play with bots).
import { ROLE_INFO, PHASES, AVATARS } from './data.js';
import { esc, rs, grade } from './ui.js';
import { bird, uiIcon, towerImg, cardBack, produce, avatarSVG, stone } from './art.js';
import { PHASE_ICON, PHASE_LINE, TRADE_LINE, backIcon } from './guide.js';

const DEV = ['१', '२', '३', '४', '५', '६'];
const WANT = {
  K: 'Sell every crate, at the best grade you can get away with.',
  D: 'Buy cheap at dawn, sell before it rots.',
  G: 'A full basket on a fixed purse.',
  M: 'Keep the scales honest, and the fees coming.',
};

export function landingView({ saved, soundBtn }) {
  return `<div class="landing">
  <section class="title-screen lp-hero">
    <div class="ts-sky"><i class="ts-stars"></i><img class="ts-moon" src="img/ui/moon.webp" alt=""></div>
    <div class="ts-sound">${soundBtn()}</div>
    <header class="ts-head"><h1 style="margin:0"><img class="wordmark-img" src="img/wordmark.svg" alt="Saunchiraiya Mandi" width="720" height="250"></h1><p class="ts-tag">Six market days · one golden sparrow</p></header>
    <div class="ts-stage" aria-hidden="true">
      <div class="ts-board"><img src="img/board.webp" alt=""></div>
      ${towerImg(210).replace('class="tower-img"', 'class="ts-tower"')}
      <div class="ts-bird">${bird(58, 'hum')}</div>
      <img class="ts-cast" src="img/cast/lineup.webp" alt="">
    </div>
    <nav class="ts-menu">
      ${saved ? `<div class="rejoin-banner"><span>Your game <b>${esc(saved.code)}</b> is still running.</span><button class="btn small gold" data-act="rejoin">Rejoin</button></div>` : ''}
      <button class="btn primary xl block lp-play" data-act="goPlay">Play</button>
      <button class="btn ghost block lp-how" data-act="codex">${uiIcon('scroll', 30)}<span>How to play</span></button>
    </nav>
    <footer class="ts-foot">4 to 6 players · phone or laptop · nothing to install</footer>
  </section>

  <section class="lp-sec lp-usool" aria-labelledby="lp-usool-h">
    <div class="lp-k rv">Mandi ka usool</div>
    <h2 id="lp-usool-h" class="lp-h rv">Every scale in this mandi can be cheated. That is the whole game.</h2>
    <p class="lp-lede rv">Saunchiraiya Mandi is a trading game about the one thing nobody can put on a scale. Grow it, stock it, buy it or police it. Call your tomatoes Grade A if you like. The Maalik keeps a ledger, and on the last night the ledger is read out loud.</p>
    <ol class="lp-rules">
      <li class="rv"><span class="num">${DEV[0]}</span><div><b>Nobody waits for a turn.</b><span>Everyone plays every phase at once, on their own phone. A full season takes about an hour.</span></div></li>
      <li class="rv"><span class="num">${DEV[1]}</span><div><b>The label is yours. The crate isn’t.</b><span>Only the Kisan knows a lot’s true grade. Everyone else trades on what was declared.</span></div>${produce('tomato', 54)}${grade('A', 'stamp-ish')}</li>
      <li class="rv"><span class="num">${DEV[2]}</span><div><b>Cash is not the score.</b><span>Each trade is judged on three numbers against the town’s benchmark. A careful Grahak can beat a rich Dukaandaar.</span></div></li>
    </ol>
  </section>

  <section class="lp-sec lp-story" aria-labelledby="lp-story-h">
    <div class="lp-k rv">Kahaani</div>
    <h2 id="lp-story-h" class="lp-h rv">The sparrow on the clock tower has gone quiet</h2>
    <div class="lp-chap rv">
      <div class="lp-art lp-art-wide"><img src="img/keyart-scene.webp" alt="Evening lanes of the mandi under the clock tower"></div>
      <div class="lp-copy"><span class="lp-n">Pehla panna</span><p>Saunchiraiya sits where the desert road meets the Ganga plains. Camel carts in from Jaisalmer, mango crates from Malihabad, onion sacks from everywhere. One mandi, one Ghanta Ghar, and one very old bird.</p></div>
    </div>
    <div class="lp-chap lp-flip rv">
      <div class="lp-art lp-art-tower"><span class="lp-glow"></span>${towerImg(260)}<div class="lp-perch">${bird(70, 'silent')}</div></div>
      <div class="lp-copy"><span class="lp-n">Doosra panna</span><p>For as long as anyone remembers, a golden sparrow has sat on the tower and sung whenever the scales were true. This season too many Grade A crates opened up Grade C. She has stopped singing.</p></div>
    </div>
    <div class="lp-chap rv">
      <div class="lp-art lp-art-tower sing"><span class="lp-glow"></span>${towerImg(260)}<div class="lp-perch">${bird(84, 'sing')}</div></div>
      <div class="lp-copy"><span class="lp-n">Teesra panna</span><p>You have six market days. Bring her song back, or get rich trying and let the mandi stay silent. The town will remember either way.</p></div>
    </div>
  </section>

  <section class="lp-sec lp-trades" aria-labelledby="lp-trades-h">
    <div class="lp-k rv">Chaar pesha</div>
    <h2 id="lp-trades-h" class="lp-h rv">Four trades. The deck decides which one is yours.</h2>
    <div class="lp-fan">${['K', 'D', 'G', 'M'].map((r, i) => `<article class="lp-trade rv" style="--i:${i};--rc:${ROLE_INFO[r].colour}">
      <div class="lp-card">${cardBack(r)}</div>
      <div class="lp-tcopy"><h3>${ROLE_INFO[r].name}<small>${ROLE_INFO[r].en}</small></h3><p class="want">${WANT[r]}</p><p>${TRADE_LINE[r]}</p><span class="purse">Starts with ${rs(ROLE_INFO[r].start)}</span></div>
    </article>`).join('')}</div>
    <p class="lp-note rv">Five players bring a second Dukaandaar. Six bring a second Kisan. Bots take any empty seat and play every trade properly.</p>
  </section>

  <section class="lp-sec lp-day" aria-labelledby="lp-day-h">
    <div class="lp-k rv">Ek din ki mandi</div>
    <h2 id="lp-day-h" class="lp-h rv">One market day, six short phases</h2>
    <p class="lp-lede rv">Every phase runs on a timer and ends early when everyone taps ready. Six days make a season.</p>
    <ol class="lp-road">${PHASES.map((p, i) => `<li class="rv" style="--i:${i}"><span class="stn">${uiIcon(PHASE_ICON[p.id], 46)}</span><div><b>${p.name}<em>${p.en}</em></b><p>${PHASE_LINE[p.id]}</p></div></li>`).join('')}</ol>
  </section>

  <section class="lp-sec lp-bluff" aria-labelledby="lp-bluff-h">
    <div class="lp-k rv">Bhaav aur bluff</div>
    <h2 id="lp-bluff-h" class="lp-h rv">Say a grade. Mean it, or don’t.</h2>
    <div class="lp-crate rv">
      <div class="lp-lot">${produce('mango', 92)}<div class="lp-tags"><span class="said">declared ${grade('A')}</span><span class="truly">truly ${grade('C')}</span></div></div>
      <div class="lp-math"><div><b>${grade('A')}</b><span>1.2 × bhaav</span></div><div><b>${grade('B')}</b><span>1.0 × bhaav</span></div><div><b>${grade('C')}</b><span>0.8 × bhaav</span></div></div>
    </div>
    <div class="lp-pair">
      <div class="lp-mini rv">${stone('eye', 64)}<div><b>Jaanch</b><p>The Maalik can open any lot or any shop shelf. A cheat caught in a jaanch is fined in front of the whole mandi.</p></div></div>
      <div class="lp-mini rv">${stone('scales', 64)}<div><b>Hisaab-kitaab</b><p>On the last night every hidden grade is turned over, one chit at a time. Each bluff that slipped through still costs the bluffer.</p></div></div>
    </div>
  </section>

  <section class="lp-sec lp-end" aria-labelledby="lp-end-h">
    <div class="lp-k rv">Aakhri raat</div>
    <h2 id="lp-end-h" class="lp-h rv">How the season ends depends on all of you</h2>
    <div class="lp-songs">
      <figure class="rv" style="--i:0">${bird(96, 'sing')}<figcaption><b>She sings</b>The scales held. The whole town hears it from the Ghanta Ghar.</figcaption></figure>
      <figure class="rv" style="--i:1">${bird(96, 'hum')}<figcaption><b>One soft song</b>A few bluffs slipped through. She sings once at dawn, then waits.</figcaption></figure>
      <figure class="rv" style="--i:2">${bird(96, 'silent')}<figcaption><b>She flies away</b>Somebody got rich. The scales didn’t. She leaves over the dunes.</figcaption></figure>
    </div>
  </section>

  <section class="lp-cta">
    <div class="lp-cta-art" aria-hidden="true"><img src="img/board.webp" alt=""></div>
    <div class="lp-cta-in rv">
      <h2 class="lp-h">The first bell is about to ring</h2>
      <p>Bring three to five friends, or let the bots fill the stalls.</p>
      <button class="btn primary xl lp-play" data-act="goPlay">Play</button>
      <button class="btn ghost lp-how" data-act="codex">${uiIcon('scroll', 28)}<span>How to play</span></button>
    </div>
    <footer class="lp-foot">Saunchiraiya Mandi · made for phones and laptops alike</footer>
  </section>
</div>`;
}

// ---------- Play hub ----------
const PACE = { brisk: 'Tez', standard: 'Theek', relaxed: 'Aaram' };
function roomsBoard(H) {
  if (H.net === 'none') return `<div class="rb-empty"><b>Rooms with friends live on the hosted game</b><span>This copy runs only in your browser, so it can’t hold rooms. Bots are ready whenever you are.</span></div>`;
  if (H.net === 'pending') return `<div class="rb-empty pulse"><b>Checking the room board…</b><span>Bots are ready right now if you don’t want to wait.</span></div>`;
  if (H.rooms == null) return `<div class="rb-empty pulse"><b>Reading the board…</b></div>`;
  if (!H.rooms.open.length) return `<div class="rb-empty"><b>No rooms are open right now</b><span>Make one and send the code to your friends. It shows up here for anyone to join.</span></div>`;
  return `<ul class="rb-list">${H.rooms.open.map((r) => {
    const a = AVATARS.find((x) => x.id === r.avatar) || AVATARS[0];
    return `<li><span class="rb-host">${avatarSVG(a, 48)}</span><div class="rb-who"><b>${esc(r.host)}’s stall</b><span>${r.days === 1 ? 'Ek din' : r.days === 3 ? 'Teen din' : 'Poora season'} · ${PACE[r.pace]} pace</span></div>
      <span class="rb-seats" aria-label="${r.filled} of ${r.size} seats taken">${Array.from({ length: r.size }, (_, i) => `<i class="${i < r.filled ? 'on' : ''}"></i>`).join('')}</span>
      <span class="rb-code">${esc(r.code)}</span><button class="btn small gold" data-act="joinOpen" data-v="${esc(r.code)}">Join</button></li>`;
  }).join('')}</ul>`;
}

export function hubView(H) {
  const online = H.net === 'db' || H.net === 'server';
  const ro = H.readOnly;
  const count = online && H.rooms ? `<span class="rb-count">${H.rooms.active} of ${H.rooms.max} rooms in play</span>` : '';
  return `<div class="hub fade-in">
    <div class="hub-sky" aria-hidden="true"><img src="img/keyart-scene.webp" alt=""></div>
    <header class="hub-head"><button class="icon-btn" data-act="home" aria-label="Back to the front page">${backIcon()}</button><div><small>Kaise aana hai?</small><h2>Choose your way in</h2></div>${H.soundBtn()}</header>
    ${H.saved ? `<div class="rejoin-banner hub-rejoin"><span>Your game <b>${esc(H.saved.code)}</b> is still running.</span><button class="btn small gold" data-act="rejoin">Rejoin</button></div>` : ''}
    <div class="hub-doors">
      <button class="door door-make" data-act="goCreate" ${online && !ro ? '' : 'disabled'}>
        <span class="door-art">${cardBack('D')}${cardBack('K')}</span><span class="door-t"><b>Make a room</b><span>Bringing friends? Get a four-letter code and send it on WhatsApp.</span></span></button>
      <button class="door door-join" data-act="goJoin" ${online && !ro ? '' : 'disabled'}>
        <span class="door-art">${stone('deal', 74)}</span><span class="door-t"><b>Join with a code</b><span>A friend already opened a stall? Type their code.</span></span></button>
      <button class="door door-bots" data-act="goPractice">
        <span class="door-art">${uiIcon('bot', 74)}</span><span class="door-t"><b>Play with bots</b><span>No friends free tonight? Bots fill every other stall, right on this device.</span></span></button>
    </div>
    ${ro ? '<p class="hub-note">You can look around, but this link is shared with you as view-only. Ask whoever sent it to make you a Contributor, then you can open and join rooms.</p>' : ''}
    <section class="roomboard" aria-labelledby="rb-h">
      <header><h3 id="rb-h">Open rooms</h3>${count}</header>
      ${roomsBoard(H)}
    </section>
    <button class="btn ghost block lp-how hub-how" data-act="codex">${uiIcon('scroll', 30)}<span>How to play</span></button>
  </div>`;
}

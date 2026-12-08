// The front of the game: a long, illustrated landing page (ethos, story, trades, a market day, the ending)
// and the Play hub (make a room, join with a code, open rooms, play with bots).
import { ROLE_INFO, PHASES, AVATARS } from './data.js';
import { esc, rs, grade } from './ui.js';
import { bird, flyingBird, uiIcon, towerImg, cardBack, produce, avatarSVG, stone, seal } from './art.js';
import { PHASE_ICON, PHASE_LINE, TRADE_LINE, backIcon } from './guide.js';

const DEV = ['१', '२', '३', '४', '५', '६'];
const WANT = {
  K: 'Sell every crate, at the best grade you can get away with.',
  D: 'Buy cheap at dawn, sell before it rots.',
  G: 'A full basket on a fixed purse.',
  M: 'Keep the scales honest, and the fees coming.',
};

export function landingView({ saved, soundBtn }) {
  const ROLES = ['K', 'D', 'G', 'M'];
  const STOPS = ['Saanjh', 'Khamoshi', 'Patte', 'Ek din', 'Jaanch', 'Hisaab', 'Chalo'];
  const lanterns = Array.from({ length: 9 }, (_, i) => `<img class="lan" style="--k:${i};--y:${Math.round(Math.sin(i / 8 * Math.PI) * 52)}px" src="img/ui/lantern.webp" alt="">`).join('');
  const feathers = Array.from({ length: 7 }, (_, i) => `<img class="fe" style="--k:${i}" src="img/ui/feather.webp" alt="">`).join('');
  const chits = [['tomato', 'A', 'A'], ['onion', 'B', 'B'], ['mango', 'A', 'C'], ['milk', 'B', 'B'], ['paneer', 'A', 'A'], ['potato', 'C', 'C']];
  return `<div class="story" data-story>
  <div class="st-rope" aria-hidden="true"><i class="st-fill"></i><span class="st-rider">${flyingBird(40)}</span>${STOPS.map((x, i) => `<b style="--k:${i}" title="${x}"></b>`).join('')}</div>
  <div class="st-sound">${soundBtn()}</div>

  <section class="st st-hero" data-sec="0">
    <div class="st-pin">
      <div class="h-sky"><i class="ts-stars"></i><img class="h-moon" src="img/ui/moon.webp" alt=""></div>
      <div class="h-board"><img src="img/board.webp" alt=""></div>
      <div class="h-tw"><img class="h-tower" src="img/tower.webp" alt=""><div class="h-bird">${bird(64, 'hum')}${flyingBird(64, 'h-fly')}</div></div>
      <div class="h-circler" aria-hidden="true">${flyingBird(56)}</div>
      <header class="h-head"><h1><img class="wordmark-img" src="img/wordmark.svg" alt="Saunchiraiya Mandi" width="720" height="250"></h1><p class="h-tag">Six market days · one golden sparrow</p></header>
      <img class="h-cast" src="img/cast/lineup.webp" alt="">
      <nav class="h-menu">
        ${saved ? `<div class="rejoin-banner"><span>Your game <b>${esc(saved.code)}</b> is still running.</span><button class="btn small gold" data-act="rejoin">Rejoin</button></div>` : ''}
        <button class="btn primary xl block lp-play" data-act="goPlay">Play</button>
        <button class="btn ghost block lp-how" data-act="codex"><img class="lp-mi" src="img/motif/taiyaari.webp" alt=""><span>How to play</span></button>
      </nav>
    </div>
  </section>

  <section class="st st-dusk" data-sec="1">
    <div class="st-pin">
      <div class="d-art"><img src="img/keyart-scene.webp" alt="Evening in the mandi lanes"></div>
      <div class="d-lan">${lanterns}</div>
      <div class="d-flyer">${flyingBird(110)}</div>
      <p class="st-line d-l1"><span>Where the desert road</span><span>meets the Ganga plains,</span></p>
      <p class="st-line d-l2"><span>one mandi never sleeps.</span></p>
    </div>
  </section>

  <section class="st st-quiet" data-sec="2">
    <div class="st-pin">
      <div class="q-halo"></div>
      <div class="q-tw"><img class="q-tower" src="img/tower.webp" alt=""><button class="q-bird" data-act="lpBird" aria-label="Tap the sparrow">${bird(96, 'silent')}</button><div class="q-feathers">${feathers}</div></div>
      <p class="st-line q-l1"><span>Too many Grade A crates</span><span>opened up Grade C.</span></p>
      <p class="st-line q-l2"><span>She stopped singing.</span></p>
    </div>
  </section>

  <section class="st st-deal" data-sec="3">
    <div class="st-pin">
      <p class="st-kick">Chaar pesha</p>
      <div class="dk">${ROLES.map((r, i) => `<button class="dk-c" style="--k:${i};--ac:${Math.abs(i - 1.5)};--col:${(i % 2) - 0.5};--row:${Math.floor(i / 2) - 0.5};--tilt:${[-5, 4, 3, -4][i]}deg;--rc:${ROLE_INFO[r].colour}" data-act="lpCard" aria-label="${ROLE_INFO[r].name}">
        <span class="dk-in"><span class="dk-back">${cardBack(r)}</span>
        <span class="dk-front"><img class="dk-emb" src="img/emblem/${r}.webp" alt=""><b>${ROLE_INFO[r].name}</b><small>${ROLE_INFO[r].en}</small><em>${WANT[r]}</em></span></span></button>`).join('')}</div>
      <p class="st-line k-l1"><span>One deck. Four trades.</span><span>You get dealt one.</span></p>
    </div>
  </section>

  <section class="st st-day" data-sec="4" data-steps="6">
    <div class="st-pin">
      <p class="st-kick">Ek din ki mandi</p>
      <div class="dial">
        <img class="sd-face" src="img/motif/sundial-face.webp" alt="">
        <div class="sd-lotus" aria-hidden="true"><img src="img/motif/sundial-lotus.webp" alt=""><i class="sd-sweep"></i></div>
        <i class="sd-shadow" aria-hidden="true"></i>
        <img class="sd-sun" src="img/motif/sundial-sun.webp" alt="">
        <div class="sd-petals" aria-hidden="true"></div>
        ${PHASES.map((p, i) => `<button class="dial-m" style="--k:${i}" data-act="lpPhase" data-v="${i}" aria-label="${p.name}"><img src="img/motif/${p.id}.webp" alt=""></button>`).join('')}
      </div>
      <div class="day-cap">${PHASES.map((p, i) => `<div class="dc" data-i="${i}"><small>${DEV[i]} / ६</small><b>${p.name}</b><span>${DAY_LINE[p.id]}</span>${i === 5 ? '<em class="tally" data-tally>₹0</em>' : ''}</div>`).join('')}</div>
    </div>
  </section>

  <section class="st st-jaanch" data-sec="5">
    <div class="st-pin">
      <p class="st-kick">Bhaav aur bluff</p>
      <button class="jc" data-act="lpJaanch" aria-label="Inspect the crate">
        <span class="jc-crate">${produce('mango', 120)}</span>
        <span class="jc-tag said">declared ${grade('A')}</span>
        <span class="jc-tag truly">truly ${grade('C')}</span>
        <img class="jc-glass" src="img/ui/glass.webp" alt="">
        <span class="jc-stamp">PAKDA GAYA</span>
      </button>
      <p class="st-line j-l1"><span>Call it Grade A if you like.</span></p>
      <p class="st-line j-l2"><span>The Maalik carries a magnifying glass.</span></p>
    </div>
  </section>

  <section class="st st-night" data-sec="6" data-steps="7">
    <div class="st-pin">
      <p class="st-kick">Hisaab-kitaab ki raat</p>
      <div class="nt-chits">${chits.map(([c, said, tru], i) => `<div class="nc ${said === tru ? 'ok' : 'bad'}" style="--k:${i}"><div class="nc-in"><div class="nc-b"><img src="img/motif/hisaab.webp" alt=""></div><div class="nc-f">${produce(c, 40)}${grade(said)}${said === tru ? '<i class="ink ok">Khara</i>' : `<i class="ink bad">Khota<small>asli ${tru}</small></i>`}</div></div></div>`).join('')}</div>
      <div class="nt-bird">${bird(150, 'sing')}<i class="nt-glow"></i></div>
      <div class="nt-arrive">${flyingBird(120)}</div>
      <p class="st-line n-l1"><span>On the last night, every chit is turned.</span></p>
      <p class="st-line n-l2"><span>Then she decides whether to sing.</span></p>
    </div>
  </section>

  <section class="st-end">
    <div class="e-art" aria-hidden="true"><img src="img/board.webp" alt=""></div>
    <div class="e-in">
      <h2>Your stall is waiting</h2>
      <p>4 to 6 players · phone or laptop · about an hour</p>
      <button class="btn primary xl lp-play" data-act="goPlay">Play</button>
      <button class="btn ghost lp-how" data-act="codex"><img class="lp-mi" src="img/motif/taiyaari.webp" alt=""><span>How to play</span></button>
    </div>
    <img class="e-cast" src="img/cast/lineup.webp" alt="">
    <div class="e-fly" aria-hidden="true">${flyingBird(70)}</div>
  </section>
  <button class="st-float btn primary" data-act="goPlay">Play</button>
</div>`;
}
const DAY_LINE = {
  khabar: 'Dhapu Bua reads the day’s bhaav on the loudspeaker.',
  taiyaari: 'Kisans label their crates. True grade optional.',
  boli: 'Dukaandaars seal their bids in red lac.',
  bazaar: 'Shops fill the Grahak’s list. Walk-ins take the rest.',
  kaamkaaj: 'Build one step down your trade’s road.',
  hisaab: 'The bahi settles. The leaderboard moves.',
};

// ---------- The scroll story engine ----------
let raf = 0, secs = [], rope = null, flt = null, live = false, pinned = {};
const clamp01 = (x) => Math.max(0, Math.min(1, x));
function frame() {
  raf = 0;
  const vh = innerHeight;
  for (const el of secs) {
    const r = el.getBoundingClientRect();
    if (r.bottom < -vh || r.top > vh * 1.5) continue;
    const span = Math.max(1, el.offsetHeight - vh);
    const p = clamp01(-r.top / span);
    el.style.setProperty('--p', p.toFixed(4));
    const n = +el.dataset.steps;
    if (n) {
      const auto = Math.min(n - 1, Math.floor(p * n * 0.999));
      const pin = pinned[el.dataset.sec];
      if (pin && pin.auto !== auto) delete pinned[el.dataset.sec];
      const k = pinned[el.dataset.sec] ? pin.k : auto;
      if (el.dataset.at !== String(k)) { el.dataset.at = k; onStep(el, k); }
    }
  }
  const doc = document.documentElement;
  const all = clamp01(scrollY / Math.max(1, doc.scrollHeight - vh));
  if (rope) rope.style.setProperty('--t', all.toFixed(4));
  if (flt) flt.classList.toggle('on', scrollY > vh * 0.9 && all < 0.94);
}
function onStep(el, k) {
  if (el.classList.contains('st-day')) {
    petals(el, k);
    const t = el.querySelector('[data-tally]');
    if (t && k === 5) { let v = 0; const end = 18460; const st = performance.now(); const go = (now) => { v = Math.min(1, (now - st) / 900); t.textContent = '₹' + Math.round(end * v).toLocaleString('en-IN'); if (v < 1 && live) requestAnimationFrame(go); }; requestAnimationFrame(go); }
  }
}
// A fistful of genda petals thrown over the wedge that just came into the light
function petals(el, k) {
  const box = el.querySelector('.sd-petals'); if (!box || el.closest('.calm')) return;
  box.textContent = '';
  for (let i = 0; i < 14; i++) {
    const p = document.createElement('i');
    const a = (k * 60 - 26 + Math.random() * 52) * Math.PI / 180, r = 18 + Math.random() * 26;
    p.style.cssText = `--x:${(Math.sin(a) * r).toFixed(1)}%;--y:${(-Math.cos(a) * r).toFixed(1)}%;--dx:${(Math.random() * 60 - 30).toFixed(0)}px;--rot:${Math.round(Math.random() * 540 - 270)}deg;--d:${(Math.random() * .25).toFixed(2)}s;--h:${Math.random() < .35 ? 48 : 30}`;
    box.appendChild(p);
  }
}
const onScroll = () => { if (!raf) raf = requestAnimationFrame(frame); };
export function startStory(root) {
  stopStory();
  const s = root.querySelector('[data-story]'); if (!s) return;
  secs = [...s.querySelectorAll('.st')]; rope = s.querySelector('.st-rope'); flt = s.querySelector('.st-float'); live = true;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) s.classList.add('calm');
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);
  frame();
}
export function stopStory() { live = false; removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); cancelAnimationFrame(raf); raf = 0; secs = []; }

// Taps inside the story. Returns a sound name for the caller to play, or nothing.
export function storyAct(a, t) {
  if (a === 'lpCard') { t.classList.toggle('turned'); return 'flip'; }
  if (a === 'lpBird') { t.classList.remove('peep'); void t.offsetWidth; t.classList.add('peep'); return 'chirp'; }
  if (a === 'lpJaanch') { t.classList.add('caught'); return 'seal'; }
  if (a === 'lpPhase') {
    const sec = t.closest('.st'); const k = +t.dataset.v;
    const n = +sec.dataset.steps; const p = +getComputedStyle(sec).getPropertyValue('--p') || 0;
    pinned[sec.dataset.sec] = { k, auto: Math.min(n - 1, Math.floor(p * n * 0.999)) }; sec.dataset.at = k; onStep(sec, k); return 'tap';
  }
  return null;
}

// ---------- Play hub ----------
const PACE = { brisk: 'Tez', standard: 'Theek', relaxed: 'Aaram' };
function roomsBoard(H) {
  if (H.net === 'none') return `<div class="rb-empty"><b>Rooms with friends live on the hosted game</b><span>This copy runs only in your browser, so it can’t hold rooms. Bots are ready whenever you are.</span></div>`;
  if (H.net === 'p2p') return `<div class="rb-empty"><b>The room lives on the host’s phone</b><span>Make a room and send the code or the WhatsApp link. Friends join straight to your phone, so keep your game open until the season ends.</span></div>`;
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
  const online = H.net === 'db' || H.net === 'server' || H.net === 'p2p';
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
    <button class="btn ghost block lp-how hub-how" data-act="codex"><img class="lp-mi" src="img/motif/taiyaari.webp" alt=""><span>How to play</span></button>
  </div>`;
}

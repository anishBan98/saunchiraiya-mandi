// The Codex: the mandi's own little book of how things work. Opened from the title screen or in game.
// Also the in-game coach strip ("Abhi kya karein").
import { ROLE_INFO, PHASES, BENCH, AVATARS } from './data.js';
import { emblem, produce, bird, uiIcon, towerImg } from './art.js';
import { COACH, LAST_DAY } from './coach.js';
import { grade, roleName } from './ui.js';

export const PHASE_ICON = { khabar: 'megaphone', taiyaari: 'scroll', boli: 'bell', bazaar: 'bags', kaamkaaj: 'package', hisaab: 'ledger' };
export const PHASE_LINE = {
  khabar: 'Dhapu Bua reads the day’s news on the loudspeaker: today’s bhaav, what the town wants, what is arriving.',
  taiyaari: 'Kisans declare grades and hidden reserves. The Grahak pins a wanted list. The Maalik sets tomorrow’s fee and can inspect.',
  boli: 'Dukaandaars seal bids for the lots in red lac. Highest price fills first, each paying its own bid.',
  bazaar: 'Shops and the godown pin asks against the Grahak’s list. Walk-in shoppers then buy what is left on the shelves.',
  kaamkaaj: 'Spend on one space of your trade’s road, or keep the cash. Everyone sees which way you fork.',
  hisaab: 'The day is settled into your bahi, and the leaderboard moves.',
};
const SCORE_NAMES = { K: ['Return on capital', 'Sell-through', 'Quality'], D: ['Return on capital', 'Inventory', 'Customers'], G: ['Basket', 'Value for money', 'Savings'], M: ['Return on fund', 'Throughput', 'Market trust'] };
export const TRADE_LINE = {
  K: 'Grows the goods and brings one lot per crop to the Boli each morning. Only the Kisan knows its true grade.',
  D: 'Buys lots at the sealed Boli and sells from a dukaan in Rangeen Bazaar. Stock that sits too long rots.',
  G: 'Feeds a household on a fixed purse. Posts a wanted list each morning with a hidden top price.',
  M: 'Keeps the mandi. Sets the fee, runs the godown, and spends jaanch to inspect lots and shelves.',
};

function pages(ctx) {
  const list = [];
  if (ctx) {
    const r = ctx.me.role; const info = ROLE_INFO[r]; const now = ctx.game.phase;
    const a = AVATARS.find((x) => x.id === ctx.room.seats[ctx.me.seat]?.avatar);
    list.push({ id: 'trade', tab: 'Your trade', html: `<div class="codex-role" style="--rc:${info.colour}">${emblem(r, 52)}<div><b>${roleName(r, a)}</b><span>${TRADE_LINE[r]}</span></div></div>
      <p>You are judged on ${SCORE_NAMES[r].map((n, i) => `<b>${n}</b> (${BENCH[r].w[i]}%)`).join(', ')}, each against the town’s benchmark. Cash matters only through those three numbers.</p>
      <ol class="codex-steps">${PHASES.map((p) => { const c = COACH[r][p.id]; return `<li class="${p.id === now ? 'now' : ''}"><span class="rm">${uiIcon(PHASE_ICON[p.id], 22)}</span><div><b>${p.name}</b><span class="en">${p.en}</span><p>${c[0]}</p><div class="tip">${c[1]}</div></div></li>`; }).join('')}</ol>` });
  }
  list.push({ id: 'story', tab: 'The story', html: `<div class="codex-art"><img class="full" src="img/keyart-scene.webp" alt=""></div>
    <h3>The bird has stopped singing</h3>
    <p>Saunchiraiya is a mandi town where the desert road from Rajasthan meets the Ganga plains of Awadh. On top of the Ghanta Ghar sits a golden sparrow. The old folk say she sings only while the mandi’s scales are true.</p>
    <p>This season too many lots called Grade A turned out to be nothing of the sort, and she has gone quiet. Six market days decide whether she sings again, and which trader the town remembers.</p>` });
  list.push({ id: 'day', tab: 'A market day', html: `<h3>Six short phases, everyone at once</h3><p>Nobody waits for a turn. Each phase has a timer, and it ends early once every player taps ready.</p>
    <ol class="codex-steps">${PHASES.map((p) => `<li><span class="rm">${uiIcon(PHASE_ICON[p.id], 22)}</span><div><b>${p.name}</b><span class="en">${p.en}</span><p>${PHASE_LINE[p.id]}</p></div></li>`).join('')}</ol>` });
  list.push({ id: 'trades', tab: 'The four trades', html: `<div class="codex-art"><img class="cast" src="img/cast/lineup.webp" alt=""></div>
    <h3>Roles are dealt at random</h3><div class="codex-roles">${['K', 'D', 'G', 'M'].map((r) => `<div class="codex-role" style="--rc:${ROLE_INFO[r].colour}">${emblem(r, 52)}<div><b>${ROLE_INFO[r].name}</b><span>${TRADE_LINE[r]}</span></div></div>`).join('')}</div>
    <p style="margin-top:.8rem">Five players add a second Dukaandaar, six add a second Kisan. Empty seats can be filled by bots who play every trade properly.</p>` });
  list.push({ id: 'grades', tab: 'Grades and bluffs', html: `<h3>Say a grade. Mean it, or don’t.</h3>
    <div class="example">${produce('tomato', 44)} <span>declared</span> ${grade('A')} <span class="vs">but truly</span> ${grade('B', 'true')}</div>
    <p>A Grade A lot sells for 1.2 times the day’s bhaav, Grade C for 0.8. Only the Kisan sees the true grade. Everyone else sees what was declared.</p>
    <p>The Maalik can spend a jaanch to inspect any lot or any shop shelf. A cheat caught in a jaanch is fined in front of the whole mandi. Bluffs that slip through are turned over one by one on the last night, and every one of them costs the bluffer.</p>
    <p>Every price, bid and ask has to sit between 60% and 125% of the day’s bhaav.</p>` });
  list.push({ id: 'score', tab: 'Winning', html: `<div class="codex-art">${towerImg(130)}</div>
    <h3>Your score, not your cash</h3>
    <p>Each trade has three numbers, judged against the town’s benchmark. Hit the benchmark on all three and you score 100. A careful Grahak can beat a rich Dukaandaar.</p>
    <p>After the sixth day comes the Hisaab-kitaab, the Night of the Ledger. Hidden grades are revealed, the leaderboard settles, and the golden sparrow decides whether to sing.</p>
    <p>Leave mid-game and your stall waits for you. Rejoin from any device with your four-digit PIN. If you stay away, a bot keeps your shop open.</p>` });
  return list;
}

export function codex(state, ctx) {
  const list = pages(ctx);
  const i = Math.max(0, list.findIndex((p) => p.id === state.page));
  const p = list[i];
  return `<div class="sheet-scrim" data-act="closeGuide"></div><aside class="codex" role="dialog" aria-modal="true" aria-label="How the mandi works">
    <header class="codex-head">${uiIcon('scroll', 36)}<div><small>${ctx ? 'Mandi ki kitaab' : 'Kaise khelein'}</small><b>${ctx ? 'The guide' : 'How the mandi works'}</b></div><button class="x" data-act="closeGuide" aria-label="Close">${closeIcon()}</button></header>
    <nav class="codex-tabs" role="tablist">${list.map((x) => `<button role="tab" data-act="codexPage" data-v="${x.id}" aria-selected="${x.id === p.id}">${x.tab}</button>`).join('')}</nav>
    <div class="codex-page" data-codex-page>${p.html}</div>
    <footer class="codex-nav">${i > 0 ? `<button class="btn small ghost" data-act="codexPage" data-v="${list[i - 1].id}">Previous</button>` : '<span></span>'}<span class="pg">${i + 1} of ${list.length}</span>${i < list.length - 1 ? `<button class="btn small gold" data-act="codexPage" data-v="${list[i + 1].id}">Next</button>` : `<button class="btn small primary" data-act="closeGuide">${ctx ? 'Back to the mandi' : 'Got it'}</button>`}</footer>
  </aside>`;
}

export function closeIcon() { return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 4 L16 16 M16 4 L4 16"/></svg>'; }
export function backIcon() { return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 4 L6.5 10 L12.5 16"/></svg>'; }

export function coachStrip(ctx) {
  const ph = ctx.game.phase; const last = ctx.game.day >= ctx.game.days;
  const c = (last && (LAST_DAY[ctx.me.role]?.[ph] || LAST_DAY.all[ph])) || COACH[ctx.me.role]?.[ph];
  if (!c) return '';
  return `<div class="coach"><div class="coach-ico">${bird(40, 'hum')}</div><div><div class="coach-k">Abhi kya karein</div><div class="coach-do">${c[0]}</div><div class="coach-tip">${c[1]}</div></div><button class="coach-q" data-act="guide" aria-label="Open the guide">?</button></div>`;
}

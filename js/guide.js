// The illustrated primer on the gate screen, and the in-game "?" sheet.
import { ROLE_INFO, PHASES, BENCH, AVATARS } from './data.js';
import { emblem, produce, bird, clockTower, seal, ROLE_COL } from './art.js';
import { COACH } from './coach.js';
import { grade, roleName } from './ui.js';

const PANELS = [
  {
    k: 'Ek', t: 'The bird has stopped singing',
    art: () => clockTower(5, 'silent', 120),
    p: 'On the Ghanta Ghar sits a golden sparrow. The old story says she sings only while the mandi’s scales are true. Lately, too many lots have been called Grade A that were nothing of the sort.',
  },
  {
    k: 'Do', t: 'Four trades, one market',
    art: () => `<div class="pp-roles">${['K', 'D', 'G', 'M'].map((r) => `<div>${emblem(r, 44)}<b style="color:${ROLE_COL[r]}">${ROLE_INFO[r].name}</b></div>`).join('')}</div>`,
    p: 'Kisans grow. Dukaandaars buy at the Boli and sell from their shops. The Grahak feeds a household on a fixed purse. The Mandi Maalik sets the fee, runs the godown and inspects. Roles are dealt at random.',
  },
  {
    k: 'Teen', t: 'Say a grade. Mean it, or don’t.',
    art: () => `<div class="pp-lots">${produce('tomato', 46)}<div class="pp-chit">said ${grade('A')}</div><div class="pp-arrow">→</div><div class="pp-chit back">was ${grade('B')}</div></div>`,
    p: 'A Kisan declares each lot’s grade and nobody else sees the truth. The Maalik can spend a jaanch to look. Whatever slips through is turned over on the last night, and every bluff found then costs the bluffer.',
  },
  {
    k: 'Chaar', t: 'Sealed bids, pinned slips',
    art: () => `<div class="pp-lots">${seal(56, '₹')}<div class="pp-slip"><b>14 Tomato</b> ${grade('B')}<span>max ₹ hidden</span></div></div>`,
    p: 'At the Boli the shops seal bids in red lac, and the highest price fills first. In the Bazaar the Grahak’s wanted slips are pinned up and the lowest ask wins them. Walk-in shoppers buy whatever is left.',
  },
  {
    k: 'Paanch', t: 'Your score, not your cash',
    art: () => `<div class="pp-bars">${[['Return', 82], ['Sell-through', 64], ['Quality', 96]].map(([n, w]) => `<div><span>${n}</span><i style="width:${w}%"></i></div>`).join('')}</div>`,
    p: 'Each role is judged on its own three numbers against the town’s benchmark, so a careful Grahak can beat a rich Dukaandaar. The best score after the Hisaab-kitaab takes the season.',
  },
  {
    k: 'Chhe', t: 'Six days. Then the ledger.',
    art: () => `<div class="pp-days">${PHASES.map((p, i) => `<div style="--i:${i}"><b>${p.name}</b><span>${p.en}</span></div>`).join('')}</div>`,
    p: 'Every market day runs through six short phases, and everyone plays at once. A full season is six days, about an hour. Leave mid-game and your seat waits for you, or a bot keeps your stall open.',
  },
];

export function primer() {
  return `<section class="primer" aria-label="How the mandi works">
    <div class="primer-head"><h3>Kaise khelein</h3><span class="tiny muted">swipe →</span></div>
    <div class="primer-track" data-primer>${PANELS.map((x, i) => `<article class="pp" style="--tilt:${i % 2 ? 0.6 : -0.6}deg">
      <div class="pp-k">${x.k}</div><div class="pp-art">${x.art()}</div><h4>${x.t}</h4><p>${x.p}</p></article>`).join('')}</div>
    <div class="primer-dots">${PANELS.map((_, i) => `<i data-pdot="${i}" class="${i ? '' : 'on'}"></i>`).join('')}</div>
  </section>`;
}

export function coachStrip(ctx) {
  const ph = ctx.game.phase; const c = COACH[ctx.me.role]?.[ph];
  if (!c) return '';
  return `<div class="coach"><div class="coach-ico">${bird(34, 'hum')}</div><div><div class="coach-k">Abhi kya karein</div><div class="coach-do">${c[0]}</div><div class="coach-tip">${c[1]}</div></div><button class="coach-q" data-act="guide" aria-label="Open the guide">?</button></div>`;
}

export function guideSheet(ctx) {
  const r = ctx.me.role; const info = ROLE_INFO[r];
  const a = ctx.room.seats[ctx.me.seat]; const now = ctx.game.phase;
  const names = { K: ['Return on capital', 'Sell-through', 'Quality'], D: ['Return on capital', 'Inventory', 'Customers'], G: ['Basket', 'Value for money', 'Savings'], M: ['Return on fund', 'Throughput', 'Market trust'] }[r];
  return `<div class="sheet-scrim" data-act="closeGuide"></div><aside class="guide" role="dialog" aria-label="Guide">
    <div class="guide-head" style="--rc:${info.colour}">${emblem(r, 40, '#fff1cf')}<div><div class="tiny">Your trade</div><b>${roleName(r, AVATARS.find((x) => x.id === a?.avatar))}</b></div><button class="x" data-act="closeGuide" aria-label="Close">✕</button></div>
    <p class="small">You are scored on ${names.map((n, i) => `<b>${n}</b> ${BENCH[r].w[i]}%`).join(', ')}. Your score against the benchmark matters, not your cash.</p>
    <ol class="guide-phases">${PHASES.map((p) => { const c = COACH[r][p.id]; return `<li class="${p.id === now ? 'now' : ''}"><b>${p.name}</b> <span class="tiny muted">${p.en}</span><div>${c[0]}</div><div class="tip">${c[1]}</div></li>`; }).join('')}</ol>
    <p class="tiny muted">Grades: A sells at 1.2× bhaav, B at 1×, C at 0.8×. Every price must sit between 60% and 125% of the day’s bhaav.</p>
  </aside>`;
}

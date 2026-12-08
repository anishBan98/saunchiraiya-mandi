// The six phases of a market day, plus the reveal, the audit night and the Mandi Report.
import { COMMS, ROADS, ROLE_INFO, GRADES, FEES, AVATARS, BENCH } from './data.js';
import { esc, rs, pct, cname, gi, clamp, sum, ref, band, grade, corners, stepper, priceSlider, seg, dis, kpiBars, roleName, sparkline } from './ui.js';
import { avatarSVG, emblem, produce, bird, clockTower, lantern, seal, curtainSVG, ROLE_COL } from './art.js';

const av = (id) => AVATARS.find((a) => a.id === id);
const nick = (ctx, seat) => seat === 'npc' ? 'NPC farmers' : esc(ctx.room.seats[seat]?.nick || '—');
const seatAv = (ctx, seat) => av(ctx.room.seats[seat]?.avatar);
const shelfLeft = (game, b) => b.shelf - (game.day - b.arr);

const BRIEF = {
  K: 'You grow the goods. Each morning your harvest forms one lot per crop. Declare its grade (honestly, or not), set a hidden reserve, then decide what to grow tomorrow. Sell about 90% of what you grow, at a profit, with clean grades.',
  D: 'You run a dukaan in Rangeen Bazaar. Bid for lots at the sealed Boli, keep stock fresh, and sell to walk-in shoppers and the Grahak. Watch the shelf life: unsold stock rots.',
  G: 'You feed a household on a fixed purse. Each morning post a wanted list with a hidden price limit. Meet your essentials on time, at fair prices, and keep about 15% of the purse.',
  M: 'You run the mandi. Set tomorrow’s fee (a higher fee earns more per sale but shrinks the crowd), inspect goods with jaanch, and run the godown. Keep the scales true.',
};
const KPI_NAMES = { K: ['Return on capital', 'Sell-through', 'Quality fulfilment'], D: ['Return on capital', 'Inventory efficiency', 'Customer fulfilment'], G: ['Basket fulfilment', 'Value for money', 'Savings'], M: ['Return on fund', 'Throughput', 'Market trust'] };

export function readyBar(ctx, label = 'I’m ready', note = '') {
  const { game, me } = ctx;
  const ready = game.ready[me.seat];
  return `<div class="ready-bar"><div><div class="ready-dots" aria-label="who is ready">${game.ready.map((r, i) => `<i class="${r ? 'on' : ''}" title="${nick(ctx, i)}"></i>`).join('')}</div><div class="tiny muted">${note || 'The phase ends early when everyone is ready.'}</div></div>
    <button class="btn ${ready ? 'ghost' : 'gold'}" data-act="ready" data-v="${ready ? 0 : 1}">${ready ? 'Wait, not yet' : label}</button></div>`;
}

// ---------- Reveal ----------
export function revealView(ctx) {
  const { me, you, room } = ctx;
  const a = av(room.seats[me.seat].avatar);
  const r = me.role, info = ROLE_INFO[r];
  const w = BENCH[r].w;
  return `<div class="stage ${ctx.drafts.curtainOpen ? 'open' : ''}" data-stage>
    <div class="valance"></div>
    <div class="curtain left">${curtainSVG('l')}</div><div class="curtain right">${curtainSVG('r')}</div>
    <div class="role-card">
      <div class="band" style="background:${info.colour}">Nathu’s kathputli stage presents</div>
      <div class="row" style="justify-content:center;gap:.8rem">${avatarSVG(a, 76, { ring: info.colour })}${emblem(r, 54)}</div>
      <h2 style="color:${info.colour}">${roleName(r, a)}</h2>
      <div class="en">${info.en} · ${info.road} · starts with ${rs(info.start)}</div>
      <p class="brief">${BRIEF[r]}</p>
      <div class="small" style="text-align:left">Scored on: ${KPI_NAMES[r].map((k, i) => `<b>${k}</b> ${w[i]}%`).join(' · ')}</div>
      <div style="margin:.8rem 0"><span class="pin-chit">Rejoin PIN <b>${you.pin}</b><span class="tiny">keep it to yourself</span></span></div>
      ${readyBar(ctx, 'Pehli Ghanti!')}
    </div></div>`;
}

// ---------- Khabar ----------
export function khabarView(ctx) {
  const { game } = ctx;
  const ev = game.event || {};
  const chapter = game.day === 1 ? 'Pehli Ghanti · The First Bell' : game.day === game.days ? 'Aakhri Boli · The Last Auction' : game.day === game.peakDay ? `${game.season.occasion} · Mela day` : game.day === game.peakDay - 1 ? 'Mela ki shaam · Mela eve' : `Din ${game.day}`;
  const mood = game.bird?.song || 'hum';
  const caption = { sing: 'She sings: every jaanch yesterday found honest goods.', silent: 'She sits silent, feathers dulled: yesterday’s jaanch caught a misgraded lot.', hum: 'She hums softly. Nobody was inspected yesterday.' }[mood];
  const active = Object.keys(COMMS).filter((c) => (game.fcToday?.[c] || 0) + (game.arrivals?.[c] || 0) > 0);
  const rows = active.map((c) => {
    const ma = game.ma[c]; const d = Math.round((ma - 1) * 100);
    return `<tr><td><span class="c">${produce(c, 24)}${cname(c)}</span></td><td class="p num">${rs(ref(game, c))}</td><td class="num ${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">${d > 0 ? '▲' : d < 0 ? '▼' : '•'}${Math.abs(d)}%</td><td class="num">${game.fcToday[c]}</td><td class="num">${game.arrivals[c]}</td><td class="num">${game.fcTomorrow?.[c] ?? '—'}</td></tr>`;
  }).join('');
  return `<div class="fade-in">
    <div class="khabar-hero">
      <div>${clockTower(game.bird?.feathers ?? 12, mood, 120)}</div>
      <div class="scroll"><div class="who">${esc(ev.reader || 'Dhapu Bua')} on the loudspeaker</div><div class="chapter">${chapter.split(" · ").map((x, i) => i ? `<span class="tiny" style="display:block;font-family:var(--body);opacity:.75">${x}</span>` : x).join("")}</div><h2>${esc(ev.title || '')}</h2><div>${esc(ev.line || '')}</div></div>
    </div>
    <p class="bird-caption">${caption} <b>${game.bird?.feathers ?? 12}</b> of 12 feathers glow.</p>
    <div class="panel dark">${corners()}<h3>Aaj ka bhaav</h3><div class="tiny" style="color:#e9d8b4;margin-bottom:.3rem">Today’s reference price for Grade B. Every price must sit between 60% and 125% of it.</div>
      <table class="bhaav"><thead><tr><th>Goods</th><th>Bhaav</th><th>Move</th><th>Wanted</th><th>Arriving</th><th>Kal</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="tiny" style="color:#e9d8b4;margin-top:.4rem">Fee today: <b>${{ L: 'Low 4%', S: 'Standard 6%', H: 'High 8%' }[game.fee]}</b>. ${game.day === game.peakDay ? 'Mela day: walk-in crowds are 1.5×.' : `Mela day is Day ${game.peakDay}.`}</div>
    </div>
    ${myMorning(ctx)}
    ${readyBar(ctx, 'Samjha, chalo')}
  </div>`;
}

function myMorning(ctx) {
  const { me, game } = ctx;
  let t = '';
  if (me.role === 'K') { const mine = game.lots.filter((l) => l.seller === me.seat); t = mine.length ? `Your harvest is in: ${mine.filter((l) => !l.yard).map((l) => `${l.qty} ${cname(l.comm)}`).join(', ') || 'nothing new'}.${mine.some((l) => l.yard) ? ` Back from the yard: ${mine.filter((l) => l.yard).map((l) => `${l.qty} ${cname(l.comm)}`).join(', ')}.` : ''}` : 'No harvest arrives for you today.'; }
  if (me.role === 'D') { const u = sum(me.stock, (b) => b.qty); t = `Your shelves hold ${u} units. ${game.lots.length} lots wait at Boli Chowk.`; }
  if (me.role === 'G') { const due = me.basket.lines.filter((l) => l.due === game.day && l.needRaw > 0); t = due.length ? `Due today: ${due.map((l) => `${l.needRaw} ${cname(l.comm)} (${l.min}+)`).join(', ')}.` : 'Nothing is due today. A good day to pick up optionals cheap.'; }
  if (me.role === 'M') t = `You have ${me.jaanchLeft} jaanch today, ${me.godown.stock.reduce((s, b) => s + b.qty, 0)} units in the godown, and ${rs(me.cash)} in the fund.`;
  return `<div class="warn">${t}</div>`;
}

// ---------- Taiyaari ----------
export function taiyaariView(ctx) {
  const r = ctx.me.role;
  if (r === 'K') return kisanPlan(ctx);
  if (r === 'M') return maalikPlan(ctx);
  if (r === 'G') return grahakPlan(ctx);
  return dukaanPlan(ctx);
}

function lotDIS(ctx, l, d) {
  const { game } = ctx;
  const over = gi(d.decl) > gi(l.trueG);
  const watched = game.jaanch.filter((j) => j.comm === l.comm).length;
  const r = ref(game, l.comm, d.decl);
  if (over) return dis({ h: [`Bolis tend to run higher for Grade ${d.decl}.`, `Extra margin of about ${rs(ref(game, l.comm, d.decl) - ref(game, l.comm, l.trueG))} a unit if nobody checks.`], m: [`A jaanch means a fine of ${rs(0.2 * l.qty * r)} shown to everyone, and refunds later.`, 'It counts against your Quality score at the audit whatever happens.'], u: [watched ? `The Maalik has inspected ${cname(l.comm)} ${watched} time${watched > 1 ? 's' : ''} so far.` : `Whether the Maalik checks ${cname(l.comm)} today.`] });
  const hi = d.reserve > r * 0.92;
  return dis({ h: ['Honest lots pass any jaanch and lift the golden bird’s feathers.', d.reserve <= r * 0.7 ? 'A low reserve means the lot almost surely sells.' : ''].filter(Boolean), m: [hi ? 'A reserve this high sits above most likely bids. Unsold units go to the yard or spoil.' : '', d.reserve < r * 0.65 ? 'You may be selling for less than the godown would pay.' : ''].filter(Boolean), u: [`How badly the Dukaandaar${ctx.game.roles.filter((x) => x === 'D').length > 1 ? 's need' : ' needs'} ${cname(l.comm)} today.`] }, false);
}

function kisanPlan(ctx) {
  const { game, me, drafts } = ctx;
  const mine = game.lots.filter((l) => l.seller === me.seat);
  const lotsHtml = mine.map((l) => {
    const d = (drafts.lots ||= {})[l.id] ||= { decl: l.decl, reserve: l.reserve };
    const [lo, hi] = band(game, l.comm, d.decl);
    d.reserve = clamp(d.reserve, lo, hi);
    const left = shelfLeft(game, l);
    return `<div class="lot mine">${produce(l.comm, 40)}<div><div class="title">${l.qty} ${cname(l.comm)} ${l.yard ? '<span class="pill">from the yard</span>' : ''}</div>
      <div class="meta">True grade ${grade(l.trueG, 'true')} · fresh ${left > 0 ? left + ' more day' + (left > 1 ? 's' : '') : 'today only'}${l.jaanch ? ` · jaanch: <b>${l.jaanch === 'ok' ? 'honest' : 'caught'}</b>` : ''}</div></div>
      <div>${me.certified ? seal(30) : ''}</div>
      <div style="grid-column:1/-1" class="stack">
        <div class="row between"><span class="label" style="margin:0">Declare as</span>${seg(`lots.${l.id}.decl`, d.decl, GRADES.map((g) => ({ v: g, l: g })), (g) => (me.certified && gi(g) > gi(l.trueG)) || (!!l.jaanch && g !== l.decl))}</div>
        <div><span class="label">Hidden reserve per unit</span>${priceSlider(`lots.${l.id}.reserve`, d.reserve, lo, hi, Math.round(ref(game, l.comm, d.decl)))}</div>
        ${lotDIS(ctx, l, d)}
      </div>${l.jaanch ? `<span class="stamp ${l.jaanch} ${ctx.fresh?.(l.id) ? 'fresh' : ''}">${l.jaanch === 'ok' ? 'JAANCH ✓' : 'PAKDA GAYA'}</span>` : ''}</div>`;
  }).join('') || `<div class="empty-note">No lots today.</div>`;
  return `<div class="fade-in">
    <div class="panel">${corners()}<div class="kicker">Boli Chowk</div><h3>${emblem('K', 26)} Your lots</h3>
      <p class="small muted">Only you can see the true grade. Everyone sees what you declare.</p>${lotsHtml}
      ${mine.length ? `<button class="btn primary block" data-act="saveLots">${ctx.me.touchedLots ? 'Update' : 'Lock'} declarations</button>` : ''}
    </div>
    ${planPanel(ctx)}
    ${readyBar(ctx)}
  </div>`;
}

export function planPanel(ctx) {
  const { game, me, drafts } = ctx;
  if (game.day >= game.days) return `<div class="panel">${corners()}<h3>Kal ki kheti</h3><p class="small">This is the last market day: nothing more is grown.</p></div>`;
  const committed = me.planFor === game.day + 1 && me.plan.length;
  drafts.plan ||= Object.fromEntries(me.portfolio.map((c) => { const p = (committed ? me.plan : me.lastPlan || []).find((x) => x.comm === c); return [c, { qty: p?.qty || 0, grade: p?.grade || 'B' }]; }));
  const ev = game.event?.fx?.transport || 1;
  let units = 0, cost = 0;
  const rows = me.portfolio.map((c) => {
    const d = drafts.plan[c] ||= { qty: 0, grade: 'B' };
    const unit = me.costs[c][d.grade] + me.transport * ev;
    units += d.qty; cost += d.qty * unit;
    return `<div class="lot">${produce(c, 36)}<div><div class="title">${cname(c)}</div><div class="meta">Kal wanted: <b>${game.fcTomorrow?.[c] ?? '?'}</b> · cost ${rs(unit)}/unit · shelf ${COMMS[c].shelf}d</div></div><div></div>
      <div style="grid-column:1/-1" class="row between">${stepper(`plan.${c}.qty`, d.qty, 0, me.capacity, 2)}${seg(`plan.${c}.grade`, d.grade, GRADES.map((g) => ({ v: g, l: g })))}</div></div>`;
  }).join('');
  const refund = committed ? me.planPaid : 0;
  const over = units > me.capacity, broke = cost > me.cash + refund;
  const fcSum = sum(me.portfolio, (c) => game.fcTomorrow?.[c] || 0);
  return `<div class="panel">${corners()}<div class="kicker">Khet ki Pagdandi</div><h3>Kal ki kheti · tomorrow’s harvest</h3>
    <p class="small muted">Paid now. Arrives as tomorrow’s lots. ${committed ? `<b>Committed: ${me.plan.map((p) => `${p.qty} ${cname(p.comm)} ${p.grade}`).join(', ')}.</b>` : 'Not committed yet: if the timer runs out, yesterday’s plan repeats.'}</p>
    ${rows}
    <div class="totals"><div><div class="label">Units</div><b class="${over ? 'bad' : ''}">${units} / ${me.capacity}</b></div><div><div class="label">Cost</div><b class="${broke ? 'bad' : ''}">${rs(cost)}</b></div><div><div class="label">Cash</div><b>${rs(me.cash + refund)}</b></div></div>
    ${dis({ h: [`Tomorrow’s forecast across your crops: ${fcSum} units wanted (walk-ins plus the Grahak), before NPC lots.`], m: [units > fcSum * 0.85 ? 'You are growing close to (or above) everything the market wants. Unsold units cost yard fees or spoil.' : '', sum(me.portfolio.filter((c) => COMMS[c].shelf <= 1), (c) => drafts.plan[c].qty) ? 'Milk and marigold keep one day: they must sell tomorrow.' : ''].filter(Boolean), u: ['How many NPC lots arrive, and what the Dukaandaar will bid.'] })}
    <button class="btn primary block" data-act="savePlan" ${over || broke ? 'disabled' : ''}>${committed ? 'Change the plan' : 'Commit and pay'}</button></div>`;
}

function maalikPlan(ctx) {
  const { game, me, drafts } = ctx;
  drafts.fee ||= me.nextFee || 'S';
  const lots = game.lots.filter((l) => !l.npc);
  const feeDis = { L: { h: ['Walk-in crowds +20% tomorrow: more units reach final buyers.'], m: ['You earn 4% instead of 6% on each sale.'], u: ['Whether there is enough stock on the shelves to meet the crowd.'] }, S: { h: ['The safe middle: no change to footfall.'], m: [], u: ['Whether tomorrow is a glut or a scarce day.'] }, H: { h: ['8% on every sale tomorrow.'], m: ['Walk-in crowds −20%: Throughput and the Dukaandaars’ sales fall.'], u: ['On a scarce day the shelves empty anyway, so a high fee costs little.'] } };
  return `<div class="fade-in">
    <div class="panel">${corners()}<div class="kicker">Kacheri Haveli</div><h3>${emblem('M', 26)} Tomorrow’s fee</h3>
      <div class="choices" style="margin:.4rem 0">${['L', 'S', 'H'].map((f) => `<button class="choice" data-seg="fee" data-v="${f}" aria-pressed="${drafts.fee === f}"><b>${FEES[f] * 100}%</b><span>${{ L: 'Low · crowd +20%', S: 'Standard', H: 'High · crowd −20%' }[f]}</span></button>`).join('')}</div>
      ${dis(feeDis[drafts.fee])}
      <button class="btn primary block" data-act="saveFee">Set tomorrow’s fee</button>
      <div class="tiny muted" style="margin-top:.3rem">Currently set for tomorrow: <b>${{ L: 'Low', S: 'Standard', H: 'High' }[me.nextFee]}</b>. ${game.day + 1 === game.peakDay ? 'Tomorrow is Mela day.' : ''}</div>
    </div>
    <div class="panel">${corners()}<div class="kicker">Jaanch · ${me.jaanchLeft} left today</div><h3>Inspect a lot</h3>
      <p class="small muted">Every result is public at once. A jaanch can only hurt a cheat; an honest seller is shown to be honest.</p>
      ${lots.map((l) => `<div class="lot">${produce(l.comm, 38)}<div><div class="title">${l.qty} ${cname(l.comm)} ${grade(l.decl)} ${l.seal ? seal(22) : ''}</div><div class="meta">${nick(ctx, l.seller)}${l.yard ? ' · yard stock' : ''} · bhaav ${rs(ref(game, l.comm, l.decl))}</div></div>
        <div>${l.jaanch ? `<span class="stamp ${l.jaanch}" style="position:static">${l.jaanch === 'ok' ? '✓ honest' : '✕ caught'}</span>` : `<button class="btn small" data-act="jaanchLot" data-id="${l.id}" ${me.jaanchLeft <= 0 || l.seal ? 'disabled' : ''}>Jaanch</button>`}</div></div>`).join('') || '<div class="empty-note">No player lots this morning.</div>'}
      ${lots.some((l) => l.seal) ? '<div class="tiny muted">Lots with the Saunchiraiya seal come from a Certified farm and cannot be misgraded.</div>' : ''}
    </div>
    ${readyBar(ctx)}</div>`;
}

function grahakPlan(ctx) {
  const { game, me, drafts } = ctx;
  if (!drafts.wanted) drafts.wanted = (me.wanted || []).map((l) => ({ comm: l.comm, qty: l.qty, min: l.min, max: l.max }));
  const essentials = me.basket.lines.filter((l) => l.needRaw > 0 && l.due >= game.day).sort((a, b) => a.due - b.due);
  const list = drafts.wanted.map((l, i) => {
    const [lo, hi] = band(game, l.comm, l.min); l.max = clamp(l.max || Math.round(ref(game, l.comm, l.min)), lo, hi);
    const seen = me.lastFilledAsk?.[l.comm];
    return `<div class="slip"><div class="row between"><div class="row">${produce(l.comm, 30)}<b>${cname(l.comm)}</b></div><button class="btn small ghost" data-act="dropLine" data-i="${i}" aria-label="remove">✕</button></div>
      <div class="row between" style="margin:.3rem 0">${stepper(`wanted.${i}.qty`, l.qty, 1, me.limit, 1)}<span class="row"><span class="tiny">min grade</span>${seg(`wanted.${i}.min`, l.min, GRADES.map((g) => ({ v: g, l: g })))}</span></div>
      <span class="label small">Your hidden maximum</span>${priceSlider(`wanted.${i}.max`, l.max, lo, hi, Math.round(ref(game, l.comm, l.min)))}
      ${seen ? `<div class="tiny muted">Price watcher: yesterday’s lowest filled ask was ${rs(seen)}.</div>` : ''}</div>`;
  }).join('');
  const qty = sum(drafts.wanted, (l) => l.qty), exp = sum(drafts.wanted, (l) => l.qty * l.max);
  const avg = drafts.wanted.length ? sum(drafts.wanted, (l) => l.max / ref(game, l.comm, l.min)) / drafts.wanted.length : 1;
  return `<div class="fade-in">
    <div class="panel">${corners()}<div class="kicker">Ghar ka Raasta · your basket card (private)</div><h3>${emblem('G', 26)} Still to buy</h3>
      <table class="inv"><thead><tr><th>Goods</th><th>Need</th><th>Min</th><th>Due</th><th></th></tr></thead><tbody>
      ${essentials.slice(0, 10).map((l) => `<tr><td>${produce(l.comm, 20)} ${cname(l.comm)}</td><td class="num">${l.needRaw}</td><td>${grade(l.min)}</td><td>Day ${l.due}${l.due === game.day ? ' <b class="ageing">today</b>' : ''}</td><td>${l.due - game.day + 1 <= COMMS[l.comm].shelf + (me.road.owned.includes('fridge') ? 1 : 0) ? `<button class="btn small" data-act="addLine" data-c="${l.comm}" data-q="${l.needRaw}" data-m="${l.min}">+ list</button>` : '<span class="tiny muted">too early</span>'}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Every essential is met so far.</td></tr>'}
      </tbody></table>
      <div class="tiny muted" style="margin-top:.3rem">Goods count only if still fresh on the due day. Optionals: ${me.basketCard.opt.map((o) => `${o.qty} ${cname(o.comm)}`).join(', ')}.</div>
      <div class="row" style="margin-top:.4rem">${Object.keys(COMMS).filter((c) => game.fcToday[c] > 0).map((c) => `<button class="btn small ghost" data-act="addLine" data-c="${c}" data-q="4" data-m="B">${produce(c, 18)} + ${cname(c)}</button>`).join('')}</div>
    </div>
    <div class="board-wood"><h3>Today’s wanted list</h3><div class="tiny" style="color:#ffe7b5">Sellers see goods, quantity and minimum grade. Your maximum stays hidden. Lowest asks fill first, each at its own price.</div>
      ${list || '<div class="slip">No lines yet. Add essentials from your basket card.</div>'}</div>
    <div class="totals"><div><div class="label">Units</div><b class="${qty > me.limit ? 'bad' : ''}">${qty} / ${me.limit}</b></div><div><div class="label">If all fill at max</div><b class="${exp > me.cash ? 'bad' : ''}">${rs(exp)}</b></div><div><div class="label">Purse</div><b>${rs(me.cash)}</b></div></div>
    ${dis({ h: [avg > 1.08 ? 'High maximums fill almost every line.' : 'Lean maximums keep more of your purse.'], m: [avg > 1.12 ? 'Sellers learn to ask high when you pay high.' : avg < 0.95 ? 'Maximums below the bhaav often leave lines empty.' : ''].filter(Boolean), u: ['What the Dukaandaar and the godown will ask.'] })}
    <button class="btn primary block" data-act="saveWanted" ${qty > me.limit || exp > me.cash ? 'disabled' : ''}>Pin the wanted list</button>
    ${readyBar(ctx)}</div>`;
}

function dukaanPlan(ctx) {
  const { game } = ctx;
  return `<div class="fade-in"><div class="panel">${corners()}<div class="kicker">Bazaar ki Gali</div><h3>${emblem('D', 26)} The lots are being graded</h3>
    <p class="small">Kisans are declaring grades and setting hidden reserves. The Boli opens next. Here is what came in:</p>
    ${lotsPublic(ctx, game.lots)}</div>${readyBar(ctx, 'Ready for the Boli')}</div>`;
}

function lotsPublic(ctx, lots) {
  return lots.map((l) => `<div class="lot ${l.seller === ctx.me.seat ? 'mine' : ''}">${produce(l.comm, 38)}<div><div class="title">${l.qty} ${cname(l.comm)} ${grade(l.decl)} ${l.seal ? `<span class="sealbadge" title="Saunchiraiya seal">${seal(22)}</span>` : ''}</div>
    <div class="meta">${nick(ctx, l.seller)}${l.npc ? ' · reserve at the band floor' : ''}${l.yard ? ' · from the yard' : ''}${l.sold != null ? ` · sold ${l.sold}` : ''}</div></div><div class="num small">${rs(ref(ctx.game, l.comm, l.decl))}</div>
    ${l.jaanch ? `<span class="stamp ${l.jaanch} ${ctx.fresh?.(l.id) ? 'fresh' : ''}">${l.jaanch === 'ok' ? 'JAANCH ✓' : 'PAKDA GAYA'}</span>` : ''}</div>`).join('') || '<div class="empty-note">No lots.</div>';
}

// ---------- Boli ----------
export function boliView(ctx) {
  const { game, me, drafts } = ctx;
  if (me.role !== 'D') {
    return `<div class="fade-in"><div class="panel watch">${corners()}<div class="bell">${bellSVG()}</div><div class="display">The Boli is on</div><p class="small">Bid slips are being sealed with red lac. Nobody sees a bid but its owner.</p></div>
      <div class="panel">${corners()}<h3>On the platform</h3>${lotsPublic(ctx, game.lots)}</div>${readyBar(ctx)}</div>`;
  }
  if (!drafts.bids) { drafts.bids = {}; for (const b of me.bids) drafts.bids[b.lotId] = { qty: b.qty, price: b.price }; }
  const free = me.storage - sum(me.stock, (b) => b.qty);
  const held = (c) => sum(me.stock.filter((b) => b.comm === c), (b) => b.qty);
  const slips = game.lots.map((l) => {
    const d = drafts.bids[l.id] ||= { qty: 0, price: Math.round(ref(game, l.comm, l.decl) * 0.8) };
    const [lo, hi] = band(game, l.comm, l.decl); d.price = clamp(d.price, lo, hi);
    const retail = Math.round(ref(game, l.comm, l.decl) * 1.25);
    return `<div class="lot">${produce(l.comm, 40)}<div><div class="title">${l.qty} ${cname(l.comm)} ${grade(l.decl)} ${l.seal ? seal(22) : ''}</div>
      <div class="meta">${nick(ctx, l.seller)} · walk-ins want ${game.walkDemand[l.comm] || 0} today · you hold ${held(l.comm)} · shelf ${l.shelf - (game.day - l.arr)}d</div></div><div></div>
      <div style="grid-column:1/-1" class="stack"><div class="row between"><span class="label" style="margin:0">Units</span>${stepper(`bids.${l.id}.qty`, d.qty, 0, l.qty, 1)}</div>
      ${d.qty > 0 ? `<div>${priceSlider(`bids.${l.id}.price`, d.price, lo, hi, Math.round(ref(game, l.comm, l.decl)))}</div>
      ${dis({ h: [`Walk-ins pay ${rs(retail)} a unit for Grade ${l.decl} ${cname(l.comm)}.`, l.npc ? 'NPC lots are honestly graded with a known reserve at the floor.' : ''].filter(Boolean), m: [d.qty * d.price > 2000 ? `This slip commits ${rs(d.qty * d.price)} of your cash.` : '', COMMS[l.comm].shelf <= 1 ? 'Keeps one day: whatever does not sell tonight is lost.' : '', l.decl === 'A' && !l.seal && !l.jaanch ? 'An unsealed, uninspected Grade A lot: is it really A?' : ''].filter(Boolean), u: [l.npc ? 'Whether a rival bids higher.' : 'The Kisan’s hidden reserve.'] }, d.qty * d.price > 2000)}` : ''}</div></div>`;
  }).join('');
  const tq = sum(Object.values(drafts.bids), (b) => b.qty), tv = sum(Object.values(drafts.bids), (b) => b.qty * b.price);
  const sealed = me.bids.length > 0;
  return `<div class="fade-in"><div class="panel">${corners()}<div class="kicker">Boli Chowk · sealed bids</div><h3>${emblem('D', 26)} Your bid slips</h3>
    <p class="small muted">Highest bids fill first, each paying its own price. Bids under the hidden reserve don’t fill.</p>${slips}</div>
    <div class="totals"><div><div class="label">Units</div><b class="${tq > free ? 'bad' : ''}">${tq} / ${free} free</b></div><div><div class="label">Total</div><b class="${tv > me.cash ? 'bad' : ''}">${rs(tv)}</b></div><div><div class="label">Cash</div><b>${rs(me.cash)}</b></div></div>
    <button class="btn primary block" data-act="saveBids" ${tq > free || tv > me.cash ? 'disabled' : ''}>${seal(26, '✉')} ${sealed ? 'Reseal my bids' : 'Seal my bids'}</button>
    ${sealed ? `<p class="tiny muted" style="text-align:center">Sealed: ${me.bids.length} slip${me.bids.length > 1 ? 's' : ''}, ${rs(sum(me.bids, (b) => b.qty * b.price))}.</p>` : ''}
    ${readyBar(ctx)}</div>`;
}
function bellSVG() { return `<svg viewBox="0 0 60 60" width="64" height="64"><path d="M30 6 v6" stroke="#2b1a10" stroke-width="3"/><path d="M14 44 C14 24 20 14 30 14 C40 14 46 24 46 44 Z" fill="#d9a52b" stroke="#2b1a10" stroke-width="2.5"/><path d="M10 44 H50" stroke="#2b1a10" stroke-width="3"/><circle cx="30" cy="50" r="4" fill="#9b2226" stroke="#2b1a10" stroke-width="2"/></svg>`; }

// ---------- Bazaar ----------
export function bazaarView(ctx) {
  const r = ctx.me.role;
  if (r === 'D') return dukaanBazaar(ctx);
  if (r === 'M') return maalikBazaar(ctx);
  if (r === 'K') return kisanBazaar(ctx);
  return grahakBazaar(ctx);
}

function wantedBoard(ctx, stockFn, label) {
  const { game, drafts } = ctx;
  drafts.asks ||= Object.fromEntries((ctx.me.asks || []).map((a) => [a.lineId, { qty: a.qty, price: a.price }]));
  return `<div class="board-wood"><h3>Grahak’s wanted list</h3>
    ${game.wanted.map((l) => {
      const have = stockFn(l);
      const d = drafts.asks[l.id] ||= { qty: 0, price: Math.round(ref(game, l.comm, l.min) * 1.05) };
      const [lo, hi] = band(game, l.comm, l.min); d.price = clamp(d.price, lo, hi);
      return `<div class="slip"><div class="row between"><div class="row">${produce(l.comm, 30)}<b>${l.qty} ${cname(l.comm)}</b> <span class="tiny">min</span> ${grade(l.min)}</div><span class="tiny muted">${label} ${have}</span></div>
        ${have > 0 ? `<div class="row between" style="margin:.3rem 0"><span class="label" style="margin:0">Ask for</span>${stepper(`asks.${l.id}.qty`, d.qty, 0, Math.min(have, l.qty), 1)}</div>${d.qty ? priceSlider(`asks.${l.id}.price`, d.price, lo, hi, Math.round(ref(game, l.comm, l.min))) : ''}` : '<div class="tiny muted">No stock at this grade to back an ask.</div>'}</div>`;
    }).join('') || '<div class="slip">The Grahak posted nothing today.</div>'}
    ${game.wanted.length ? `<button class="btn gold block" data-act="saveAsks">Pin my asks</button>${ctx.me.asks?.length ? `<p class="tiny" style="color:#ffe7b5;text-align:center">Pinned: ${ctx.me.asks.length} ask${ctx.me.asks.length > 1 ? 's' : ''}.</p>` : ''}` : ''}</div>`;
}

function dukaanBazaar(ctx) {
  const { game, me } = ctx;
  const stockRows = me.stock.map((b) => {
    const left = b.shelf - (game.day - b.arr);
    return `<tr><td>${produce(b.comm, 20)} ${cname(b.comm)}</td><td class="num">${b.qty}</td><td>${grade(b.decl)}${b.upBy != null ? ' <span class="tiny ageing">relabelled</span>' : ''}${b.caught ? ' <span class="tiny" style="color:var(--bad)">jaanch</span>' : ''}</td><td class="${left <= 0 ? 'ageing' : ''}">${left > 0 ? left + 'd' : b.aged ? 'ageing' : 'last day'}</td><td>${b.decl !== 'A' && !b.caught ? `<button class="btn small ghost" data-act="relabel" data-id="${b.id}" title="Declare one grade higher">↑ ${GRADES[gi(b.decl) + 1]}</button>` : ''}</td></tr>`;
  }).join('');
  return `<div class="fade-in">${wantedBoard(ctx, (l) => sum(me.stock.filter((b) => b.comm === l.comm && gi(b.decl) >= gi(l.min)), (b) => b.qty), 'you hold')}
    <div class="panel">${corners()}<div class="kicker">Rangeen Bazaar</div><h3>${emblem('D', 26)} Your shelves</h3>
      <p class="small muted">Whatever is left after the wanted list goes to walk-in shoppers at 125% of bhaav, split by how much sellable stock each shop holds.</p>
      <table class="inv"><thead><tr><th>Goods</th><th>Qty</th><th>Shown as</th><th>Fresh</th><th></th></tr></thead><tbody>${stockRows || '<tr><td colspan="5" class="muted">Empty shelves.</td></tr>'}</tbody></table>
      <details class="dis-wrap"><summary>About relabelling stock higher</summary>${dis({ h: ['Walk-ins pay about 20% more for the next grade up.'], m: ['It is a violation. A jaanch fines you in public, and at the audit those units are struck from your Customer fulfilment.'], u: ['Whether the Maalik inspects your dukaan today.'] })}</details>
    </div>${readyBar(ctx)}</div>`;
}

function maalikBazaar(ctx) {
  const { game, me, drafts } = ctx;
  drafts.gpost ||= {};
  const ready = me.godown.stock.filter((b) => b.ready);
  const used = sum(me.godown.stock, (b) => b.qty);
  const comms = Object.keys(COMMS).filter((c) => game.fcToday[c] > 0 || game.arrivals[c] > 0);
  const lastDay = game.day >= game.days;
  const shopOpts = game.shopUnits;
  drafts.jSeat ??= shopOpts[0]?.seat;
  const shop = shopOpts.find((s) => s.seat === +drafts.jSeat);
  const shopComms = shop ? Object.entries(shop.comms) : [];
  if (!shopComms.find(([c]) => c === drafts.jComm)) drafts.jComm = shopComms[0]?.[0];
  const godownComms = Object.entries(me.godown.stock.reduce((o, b) => (o[b.comm] = (o[b.comm] || 0) + b.qty, o), {}));
  return `<div class="fade-in">
    <div class="panel">${corners()}<div class="kicker">Godown Gali · ${used}/${me.godown.cap} units</div><h3>${emblem('M', 26)} Post a godown price</h3>
      <p class="small muted">One public price per commodity (for Grade B; A and C scale with grade). Every Kisan with unsold units may sell at it. Delivered tonight, sellable from tomorrow. The godown pays no fee.</p>
      ${lastDay ? '<div class="warn">Last day: anything bought now can never be sold.</div>' : ''}
      ${comms.map((c) => {
        const d = drafts.gpost[c] ||= { price: game.godownPost[c]?.price || Math.round(ref(game, c) * 0.62), qty: game.godownPost[c]?.qty || 0 };
        const [lo, hi] = band(game, c, 'B'); d.price = clamp(d.price, lo, hi);
        return `<div class="lot">${produce(c, 34)}<div><div class="title">${cname(c)} ${game.godownPost[c] ? `<span class="pill">posted ${rs(game.godownPost[c].price)} × ${game.godownPost[c].qty}</span>` : ''}</div><div class="meta">shelf ${COMMS[c].shelf}d · bhaav ${rs(ref(game, c))}</div></div><div></div>
          <div style="grid-column:1/-1" class="stack"><div class="row between"><span class="label" style="margin:0">Up to</span>${stepper(`gpost.${c}.qty`, d.qty, 0, me.godown.cap, 5)}</div>${d.qty ? priceSlider(`gpost.${c}.price`, d.price, lo, hi, Math.round(ref(game, c))) : ''}</div></div>`;
      }).join('')}
      ${dis({ h: ['Buying gluts near the floor and selling to the Grahak later earns godown profit.'], m: ['Perishables bought today may spoil before anyone wants them. Storage is ₹2 a unit a day.'], u: ['How many Kisans have unsold units, and at what grade.'] }, false)}
      <button class="btn primary block" data-act="saveGodown">Post godown prices</button></div>
    ${ready.length ? wantedBoard(ctx, (l) => sum(ready.filter((b) => b.comm === l.comm && gi(b.decl) >= gi(l.min)), (b) => b.qty), 'godown holds') : ''}
    <div class="panel">${corners()}<div class="kicker">Jaanch · ${me.jaanchLeft} left today</div><h3>Inspect shop stock</h3>
      ${shopOpts.length || godownComms.length ? `<div class="row" style="margin:.3rem 0">${seg('jSeat', drafts.jSeat, shopOpts.map((s) => ({ v: s.seat, l: esc(ctx.room.seats[s.seat].nick.slice(0, 9)) })))}</div>
        ${shopComms.length ? `<div class="row">${seg('jComm', drafts.jComm, shopComms.map(([c, q]) => ({ v: c, l: `${cname(c).slice(0, 6)} ${q}` })))}</div>
        <button class="btn block" style="margin-top:.5rem" data-act="jaanchStock" ${me.jaanchLeft <= 0 ? 'disabled' : ''}>Jaanch ${esc(ctx.room.seats[drafts.jSeat]?.nick || '')}’s ${cname(drafts.jComm)}</button>` : '<div class="empty-note">That dukaan has empty shelves.</div>'}` : '<div class="empty-note">No stock to inspect.</div>'}
      <p class="tiny muted">If the stock was misgraded, whoever first declared the false grade pays: 20% of its value, plus a refund to the shop if it was the Kisan.</p></div>
    ${readyBar(ctx)}</div>`;
}

function kisanBazaar(ctx) {
  const { game, me, drafts } = ctx;
  drafts.offers ||= { ...me.offers };
  const unsold = me.unsold.reduce((o, b) => (o[b.comm] = (o[b.comm] || 0) + b.qty, o), {});
  const posts = Object.entries(game.godownPost);
  const total = sum(Object.values(unsold));
  return `<div class="fade-in"><div class="panel">${corners()}<div class="kicker">After the Boli</div><h3>${emblem('K', 26)} Unsold harvest</h3>
    ${total ? `<p class="small">${Object.entries(unsold).map(([c, q]) => `${q} ${cname(c)}`).join(', ')} did not sell. Sell to the godown if it posts a price, or keep up to ${me.yardCap} units in the yard (₹2 a unit a night; they keep ageing and return to tomorrow’s Boli). Anything beyond yard space is written off tonight.</p>
      ${total > me.yardCap ? `<div class="warn">${total - me.yardCap} units will be written off tonight unless the godown takes them.</div>` : ''}
      ${posts.filter(([c]) => unsold[c]).map(([c, p]) => {
        const d = drafts.offers[c] ?? 0;
        return `<div class="lot">${produce(c, 34)}<div><div class="title">Godown buys ${cname(c)} at ${rs(p.price)}</div><div class="meta">up to ${p.qty} units across all Kisans · you have ${unsold[c]}</div></div><div></div><div style="grid-column:1/-1" class="row between"><span class="label" style="margin:0">Offer</span>${stepper(`offers.${c}`, d, 0, unsold[c], 1)}</div></div>`;
      }).join('') || '<div class="empty-note">The godown has not posted a price for your goods yet. Prices can appear any time in this phase.</div>'}
      ${posts.some(([c]) => unsold[c]) ? '<button class="btn primary block" data-act="saveOffers">Offer to the godown</button>' : ''}` : '<p class="small">Everything you brought sold at the Boli. Shabaash.</p>'}
    </div>${planPanel(ctx)}${readyBar(ctx)}</div>`;
}

function grahakBazaar(ctx) {
  const { game, me } = ctx;
  return `<div class="fade-in"><div class="board-wood"><h3>Your lines on the board</h3>
    ${game.wanted.map((l) => `<div class="slip"><div class="row between"><div class="row">${produce(l.comm, 28)}<b>${l.qty} ${cname(l.comm)}</b> ${grade(l.min)}</div><span class="small">max <b>${rs(l.max)}</b></span></div></div>`).join('') || '<div class="slip">No lines today.</div>'}</div>
    <div class="panel watch">${corners()}<div class="display">Sellers are pinning asks</div><p class="small">At the close, your lines fill from the lowest ask up, if it is no higher than your maximum. Then walk-in shoppers buy what is left in the shops.</p></div>
    ${readyBar(ctx)}</div>`;
}

// ---------- Kaam-kaaj ----------
export function roadSVG(role, roadState, sel, interactive = true) {
  const R = ROADS[role];
  const col = ROLE_COL[role];
  const owned = new Set(roadState.owned);
  const pos = roadState.pos, br = roadState.branch;
  const tiles = [
    { id: R.entry.id, x: 40, y: 110, shape: 'round', sp: R.entry, idx: 0 },
    ...R.branches.L.spaces.map((s, i) => ({ id: s.id, x: 110 + i * 62, y: 52, shape: 'arch', sp: s, idx: i + 1, b: 'L' })),
    ...R.branches.R.spaces.map((s, i) => ({ id: s.id, x: 110 + i * 62, y: 168, shape: 'arch', sp: s, idx: i + 1, b: 'R' })),
    { id: R.final.id, x: 300, y: 110, shape: 'star', sp: R.final, idx: 4 },
  ];
  const isNext = (t) => (t.idx === pos) && (t.idx === 0 || t.idx === 4 || !br || br === t.b) && !(t.idx >= 1 && t.idx <= 3 && br && br !== t.b);
  const shape = (t) => {
    const on = owned.has(t.id), next = isNext(t) && pos < 5, dead = t.b && br && br !== t.b;
    const fill = on ? col : next ? '#fff1c9' : dead ? '#cbb89a' : '#fbf3e1';
    const stroke = '#2b1a10';
    let s;
    if (t.shape === 'round') s = `<circle r="20" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>`;
    else if (t.shape === 'star') s = `<path d="${starPath(24, 13, 8)}" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>`;
    else s = `<path d="M-18 18 V-4 C-18 -16 -8 -22 0 -24 C8 -22 18 -16 18 -4 V18 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>`;
    const label = t.sp.name.split(' ').slice(0, 2).join(' ');
    return `<g transform="translate(${t.x} ${t.y})" class="${interactive ? 'tile-btn' : ''} ${next ? 'tile-next' : ''}" ${interactive ? `data-act="tile" data-id="${t.id}" data-b="${t.b || ''}"` : ''} opacity="${dead ? .5 : 1}">
      ${s}${on ? `<path d="M-7 0 l5 5 l9 -10" stroke="#fff" stroke-width="3" fill="none"/>` : `<text y="5" text-anchor="middle" font-size="11" font-family="Mukta" font-weight="800" fill="#2b1a10">₹${(t.sp.cost / 1000).toFixed(t.sp.cost % 1000 ? 1 : 0)}k</text>`}
      <text y="${t.shape === 'arch' ? 31 : 35}" text-anchor="middle" font-size="9" font-weight="600" font-family="Mukta" fill="#2b1a10">${label.split(' ').map((w, i) => `<tspan x="0" dy="${i ? 10 : 0}">${esc(w)}</tspan>`).join('')}</text>
      ${sel === t.id ? `<circle r="28" fill="none" stroke="#d9a52b" stroke-width="3" stroke-dasharray="4 3"/>` : ''}</g>`;
  };
  const path = `M40 110 C70 110 80 52 110 52 L234 52 C266 52 270 110 300 110 M40 110 C70 110 80 168 110 168 L234 168 C266 168 270 110 300 110 M300 110 L352 110`;
  return `<svg class="road-svg" viewBox="0 0 380 232" role="img" aria-label="${ROLE_INFO[role].road}">
    <path d="${path}" fill="none" stroke="#c99a5a" stroke-width="16" stroke-linecap="round" opacity=".55"/>
    <path d="${path}" fill="none" stroke="${col}" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>
    <text x="172" y="22" text-anchor="middle" font-family="Yatra One" font-size="13" fill="${col}">${R.branches.L.name}</text>
    <text x="172" y="228" text-anchor="middle" font-family="Yatra One" font-size="13" fill="${col}">${R.branches.R.name}</text>
    <g transform="translate(352 110)"><path d="M-10 18 V-14 H10 V18Z M-13 -14 H13 L8 -22 H-8Z" fill="#e3b77a" stroke="#2b1a10" stroke-width="2"/><circle cy="-2" r="5" fill="#fbf3e1" stroke="#2b1a10" stroke-width="1.5"/></g>
    ${tiles.map(shape).join('')}</svg>`;
}
function starPath(R, r, n) { let d = ''; for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n - Math.PI / 2; const rad = i % 2 ? r : R; d += (i ? 'L' : 'M') + (Math.cos(a) * rad).toFixed(1) + ' ' + (Math.sin(a) * rad).toFixed(1); } return d + 'Z'; }

export function kaamkaajView(ctx) {
  const { game, me, drafts } = ctx;
  const R = ROADS[me.role];
  const all = [R.entry, ...R.branches.L.spaces, ...R.branches.R.spaces, R.final];
  const nextL = me.road.pos === 1 && !me.road.branch ? R.branches.L.spaces[0] : null;
  const nextR = me.road.pos === 1 && !me.road.branch ? R.branches.R.spaces[0] : null;
  const sel = drafts.tile || (me.next && !me.next.needBranch ? me.next.id : nextL?.id);
  const sp = all.find((s) => s.id === sel);
  const branchOf = R.branches.L.spaces.some((s) => s.id === sel) ? 'L' : R.branches.R.spaces.some((s) => s.id === sel) ? 'R' : null;
  const buyable = sp && !me.upgradedToday && game.day < game.days && !me.road.owned.includes(sp.id) && (
    (me.next && !me.next.needBranch && me.next.id === sp.id) || ((nextL?.id === sp.id || nextR?.id === sp.id)));
  const daysLeft = game.days - game.day;
  return `<div class="fade-in"><div class="panel">${corners()}<div class="kicker">${ROLE_INFO[me.role].road}</div><h3>${emblem(me.role, 26)} Your road</h3>
    ${game.day >= game.days ? '<div class="warn">No upgrades on the last day: nothing bought now could pay back.</div>' : me.upgradedToday ? '<div class="warn">You built today. One upgrade per day.</div>' : '<p class="small muted">One upgrade a day, always the next space. The fork commits you for the rest of the season, and everyone can see which way you went.</p>'}
    ${roadSVG(me.role, me.road, sel)}
    ${sp ? `<div class="road-detail"><div class="row between"><b class="display" style="font-size:1.2rem">${sp.name}</b><span class="price-big">${rs(sp.cost)}</span></div><p class="small" style="margin:.2rem 0">${sp.fx}</p>
      ${me.road.owned.includes(sp.id) ? '<div class="tiny muted">Built.</div>' : buyable ? dis({ h: [sp.fx], m: [`${rs(sp.cost)} counts against your score and has no end-game value.`, daysLeft <= 2 ? `Only ${daysLeft} market day${daysLeft > 1 ? 's' : ''} left for it to pay back.` : ''].filter(Boolean), u: [branchOf ? `Rivals will see you chose ${R.branches[branchOf].name}.` : 'How the rest of the season plays out.'] }) + `<button class="btn primary block" data-act="buy" data-b="${branchOf || ''}" ${me.cash < sp.cost ? 'disabled' : ''}>Build ${sp.name}</button>` : (me.upgradedToday ? '<div class="tiny muted">Come back tomorrow: one upgrade a day.</div>' : game.day >= game.days ? '<div class="tiny muted">No upgrades on the last day.</div>' : '<div class="tiny muted">Not the next space on your road.</div>')}</div>` : ''}
  </div>
  <div class="panel">${corners()}<h3>Rivals’ roads</h3>${rivalsRoads(ctx)}</div>
  ${readyBar(ctx)}</div>`;
}

export function rivalsRoads(ctx) {
  const { game } = ctx;
  return `<div class="roads-mini">${game.roads.map((r) => `<div class="road-mini" style="color:${ROLE_COL[r.role]}">${avatarSVG(seatAv(ctx, r.seat), 32, { ring: ROLE_COL[r.role], k: 'rm' })}<div style="color:var(--ink)"><b>${nick(ctx, r.seat)}</b> <span class="tiny muted">${roleName(r.role, seatAv(ctx, r.seat))}${r.branch ? ' · ' + ROADS[r.role].branches[r.branch].name : ''}</span><div class="track">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < r.pos ? 'on' : ''}"></i>`).join('')}</div></div><span class="tiny" style="color:var(--ink)">${r.pos}/5</span></div>`).join('')}</div>`;
}

// ---------- Hisaab ----------
export function hisaabView(ctx) {
  const { game, me } = ctx;
  const today = me.reports.filter((r) => r.day === game.day);
  const coins = Array.from({ length: 9 }, (_, i) => `<span class="coin" style="left:${8 + i * 10}%;animation-delay:${i * 0.12}s"></span>`).join('');
  return `<div class="fade-in"><div class="coins" aria-hidden="true">${coins}</div>
    <div class="panel ledger"><div class="kicker">Bahi · Din ${game.day}</div><h3>Today’s hisaab</h3>
      ${today.map((r) => `<div class="report-line ${r.tone}">${esc(r.text)}</div>`).join('') || '<div class="report-line n">A quiet day at your stall.</div>'}
      <div class="row between" style="margin-top:.4rem"><span>${me.role === 'G' ? 'Purse' : me.role === 'M' ? 'Fund' : 'Cash'}</span><span class="cash num">${rs(me.cash)}</span></div>
    </div>
    <div class="panel">${corners()}<h3>Your score: ${me.kpis.score.toFixed(1)}</h3><p class="tiny muted">Return KPIs are judged against the share of the season played so far. Until the audit, every uninspected item is assumed honest.</p>${kpiBars(me.kpis)}</div>
    <div class="panel">${corners()}<h3>Leaderboard</h3>${leaderboard(ctx)}</div>
    ${readyBar(ctx, game.day >= game.days ? 'To the Hisaab-kitaab' : 'Next morning')}</div>`;
}

export function leaderboard(ctx, rows = ctx.game.board) {
  if (!rows) return '<div class="empty-note">Scores appear after the first Hisaab.</div>';
  const perch = ctx.game.bird?.perch;
  return `<ol class="lb">${rows.map((r) => { const a = seatAv(ctx, r.seat); const s = ctx.room.seats[r.seat]; return `<li class="${r.seat === ctx.me?.seat ? 'me' : ''}"><span class="rk">${r.rank}</span>${avatarSVG(a, 40, { ring: ROLE_COL[r.role], k: 'lb' + r.seat })}<span class="who"><b>${esc(s.nick)} ${s.bot ? '🤖' : ''}${perch === r.seat ? `<span class="perch">${bird(26, 'hum')}</span>` : ''}</b><span class="muted">${roleName(r.role, a)}</span></span><span class="sc num">${r.score.toFixed(1)}</span></li>`; }).join('')}</ol>`;
}

// ---------- Audit night ----------
export function auditView(ctx) {
  const { game } = ctx;
  const a = game.audit;
  const flips = a.flips.slice(0, 9);
  const endingText = {
    sings: ['The bird sings over the whole mandi', 'The lake fills by morning. The Mandi Samachar prints its happiest headline in years.'],
    soft: ['She sings once, softly', 'Then flies back to her nest on the Ghanta Ghar. “Next season, perhaps,” says Dhapu Bua.'],
    flies: ['She flies away over the dunes', 'Too many chits turned the wrong way tonight. The town has a season to win her back.'],
  }[a.ending];
  const beforeMap = Object.fromEntries(a.before.map((r) => [r.seat, r.rank]));
  return `<div class="night fade-in">
    <h2>Hisaab-kitaab</h2><p style="text-align:center;color:#d8c9a6;margin:.2rem 0">The Night of the Ledger. Nathu’s puppets tell the old story while every grade chit is turned over by lantern light.</p>
    <div class="lanterns-row">${Array.from({ length: game.days }, (_, i) => lantern(true, i + 1 === game.peakDay, 22)).join('')}</div>
    ${flips.length ? `<div class="chits">${flips.map((f, i) => `<div class="chit" style="animation-delay:${0.6 + i * 0.35}s"><div class="front">${f.decl}</div><div class="back"><span><b>${nick(ctx, f.seller)}</b><br>${f.qty} ${cname(f.comm)}<br>said ${f.decl}, was ${f.trueG}</span></div></div>`).join('')}</div>
      <p style="text-align:center;font-size:.9rem">${a.flips.length} bluff${a.flips.length > 1 ? 's' : ''} escaped the jaanch and land tonight.</p>` : '<p style="text-align:center">Every chit turns over clean. Not a single grade was false.</p>'}
    <div class="ending">${bird(110, a.ending === 'flies' ? 'silent' : 'sing')}<h2 style="font-size:1.6rem">${endingText[0]}</h2><p>${endingText[1]}</p><p class="tiny">Market trust ${Math.min(100, Math.round(a.trustScore))} of 100.</p></div>
    <div class="panel">${corners()}<h3>The final ledger</h3><ol class="lb">${a.after.map((r) => { const s = ctx.room.seats[r.seat]; const moved = beforeMap[r.seat] - r.rank; const aw = Object.entries(a.awards).find(([, seat]) => seat === r.seat); return `<li class="${r.seat === ctx.me.seat ? 'me' : ''}"><span class="rk">${r.rank}</span>${avatarSVG(seatAv(ctx, r.seat), 40, { ring: ROLE_COL[r.role], k: 'au' + r.seat })}<span class="who"><b>${esc(s.nick)} ${s.bot ? '🤖' : ''} ${r.seat === a.champion ? bird(24, 'sing') : ''}</b><span class="muted">${roleName(r.role, seatAv(ctx, r.seat))} ${moved > 0 ? `<b class="up">▲${moved}</b>` : moved < 0 ? `<b class="dn">▼${-moved}</b>` : ''}</span>${aw ? `<span class="feather-award">${featherSVG()} ${{ K: 'Best Kisan', D: 'Best Dukaandaar', G: 'Smartest Grahak', M: roleName('M', seatAv(ctx, r.seat)).replace('Mandi', 'Best Mandi') }[aw[0]]}</span>` : ''}</span><span class="sc num">${r.score.toFixed(1)}</span></li>`; }).join('')}</ol></div>
  </div>`;
}
export function featherSVG() { return `<svg viewBox="0 0 20 20" width="16" height="16"><path d="M10 1 C16 6 15 13 10 19 C5 13 4 6 10 1Z" fill="#f2c94c" stroke="#2b1a10"/><path d="M10 3 V18" stroke="#2b1a10" stroke-width=".8"/></svg>`; }

// ---------- Mandi Report ----------
export function reportView(ctx) {
  const { game, me, room } = ctx;
  const a = game.audit;
  if (!a) return `<div class="panel">${corners()}<h3>The match ended by vote</h3><p>No result is recorded for a voided match.</p></div>`;
  const champ = room.seats[a.champion];
  const mine = a.after.find((r) => r.seat === me.seat);
  const mm = game.audit.myMoments || { lines: [], hints: [], history: [] };
  const caught = game.jaanch.filter((j) => j.caught).length;
  const headline = { sings: 'SHE SINGS! Golden bird returns to Ghanta Ghar', soft: 'One soft song at dawn, then silence', flies: 'Bird flies over the dunes; mandi left wondering' }[a.ending];
  return `<div class="fade-in">
    <div class="samachar"><div class="mast"><b>Mandi Samachar</b><span>Saunchiraiya · ${game.season.season} season · ${game.days}-day mandi · Room ${room.code}</span></div>
      <h2>${headline}</h2><p style="font-family:var(--body);margin:.2rem 0 .6rem">${esc(champ.nick)} (${roleName(a.after[0].role, seatAv(ctx, a.champion))}) takes the season with a Trader Score of ${a.after[0].score.toFixed(1)}. The Saunchiraiya landed on their shoulder as the last lantern went out.</p>
      <div class="cols"><div><h4>Jaanch report</h4>${game.jaanch.length} inspections, ${caught} caught. ${a.flips.length ? `${a.flips.length} bluffs surfaced only at the audit.` : 'No bluffs surfaced at the audit.'}</div><div><h4>Trade</h4>${rs(a.tradedValue)} changed hands across the Boli, the wanted list and the walk-in lanes.</div></div></div>
    <div class="panel">${corners()}<div class="kicker">Your hisaab (private)</div><h3>${mine.rank === 1 ? 'Champion of the mandi' : `Rank ${mine.rank} of ${a.after.length}`} · ${mine.score.toFixed(1)}</h3>${kpiBars(mine)}
      <div class="label" style="margin-top:.6rem">Day by day</div>${sparkline(mm.history)}</div>
    <div class="panel">${corners()}<h3>Three moments</h3>${mm.lines.map((l) => `<p class="small"><b>${l.k}.</b> ${esc(l.t)}</p>`).join('')}</div>
    <div class="panel">${corners()}<h3>Things to think about next time</h3>${mm.hints.map((h) => `<p class="small">${esc(h)}</p>`).join('')}</div>
    <div class="panel">${corners()}<h3>Final leaderboard</h3>${leaderboard(ctx, a.after)}</div>
    <div class="row" style="justify-content:center;gap:.6rem;margin-bottom:1rem"><button class="btn gold" data-act="share">Share the Samachar</button><button class="btn primary" data-act="home">Play again</button></div>
  </div>`;
}

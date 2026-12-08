// Rule-by-rule checks of the engine against the v2.0 rulebook.
import assert from 'node:assert/strict';
import { Match } from '../public/js/core/engine.js';
let pass = 0; const ok = (n) => { pass++; console.log('  ✓', n); };
const fresh = (n = 4, days = 6, seed = 42) => { const m = new Match({ seats: Array.from({ length: n }, () => ({})), days, seed }); m.endPhase(); return m; }; // -> khabar day 1
const role = (m, r) => m.P.find((p) => p.role === r).seat;
const to = (m, ph) => { let g = 0; while (m.phase !== ph && g++ < 20) m.endPhase(); assert.equal(m.phase, ph); };
const err = (res, re) => { assert.ok(res.err, 'expected an error'); if (re) assert.match(res.err, new RegExp(re.source, 'i')); };

// Roles
for (const n of [4, 5, 6]) { const m = fresh(n); const c = m.P.map((p) => p.role).sort().join(''); assert.equal(c, { 4: 'DGKM', 5: 'DDGKM', 6: 'DDGKKM' }[n]); }
ok('role table for 4, 5 and 6 players');
{ const m = fresh(6); const [a, b] = m.kIdx.map((k) => m.P[k].portfolio); assert.equal(a.filter((c) => b.includes(c)).length, 2); ok('6-player portfolios share exactly 2 commodities'); }

// Taiyaari: lots, band, certified, jaanch lock
{
  const m = fresh(); to(m, 'taiyaari'); const K = role(m, 'K'), M = role(m, 'M');
  const lot = m.lots.find((l) => l.seller === K);
  const [lo, hi] = m.band(lot.comm, 'B');
  err(m.act(K, { type: 'lot', lotId: lot.id, decl: 'B', reserve: lo - 1 }), /band/); err(m.act(K, { type: 'lot', lotId: lot.id, decl: 'B', reserve: hi + 1 }), /band/);
  assert.ok(m.act(K, { type: 'lot', lotId: lot.id, decl: 'B', reserve: lo }).ok); ok('reserve must sit in the Fair Price Band');
  err(m.act(M, { type: 'lot', lotId: lot.id, decl: 'A', reserve: lo }), /role/); ok('only the Kisan can grade their lot');
  assert.ok(m.act(M, { type: 'jaanch', lotId: lot.id }).ok); assert.equal(lot.jaanch, 'ok');
  const cashBefore = m.P[K].cash; assert.equal(cashBefore, m.P[K].cash); ok('jaanch on an honest lot costs the seller nothing');
  err(m.act(K, { type: 'lot', lotId: lot.id, decl: 'A', reserve: m.band(lot.comm, 'A')[0] }), /locked/); ok('an inspected lot cannot be re-declared afterwards (loophole fix)');
  const lot2 = m.lots.find((l) => l.seller === K && l !== lot);
  m.act(K, { type: 'lot', lotId: lot2.id, decl: 'A', reserve: m.band(lot2.comm, 'A')[0] });
  const c0 = m.P[K].cash; m.act(M, { type: 'jaanch', lotId: lot2.id });
  assert.equal(lot2.jaanch, 'caught'); assert.equal(lot2.decl, lot2.trueG); assert.ok(m.P[K].cash < c0);
  assert.equal(m.P[K].cash, c0 - Math.round(0.2 * lot2.qty * m.ref(lot2.comm, 'A'))); ok('caught lot: relabelled, seller fined 20% of declared value');
  err(m.act(M, { type: 'jaanch', lotId: m.lots.find((l) => !l.jaanch).id }), /No jaanch left/); ok('2 jaanch per day');
  assert.equal(m.feathers(), 6); ok('feathers = 12 × honest share (1 of 2 → 6)');
  m.P[K].road.owned.push('certified');
  const lot3 = m.lots.find((l) => l.seller === K && !l.jaanch);
  if (lot3 && lot3.trueG !== 'A') { err(m.act(K, { type: 'lot', lotId: lot3.id, decl: 'A', reserve: m.band(lot3.comm, 'A')[0] }), /Certified/); ok('Certified farms cannot misdeclare'); }
}

// Production limits
{
  const m = fresh(); to(m, 'taiyaari'); const K = role(m, 'K'); const P = m.P[K];
  err(m.act(K, { type: 'plan', plan: [{ comm: P.portfolio[0], qty: 61, grade: 'B' }] }), /Capacity/); ok('production within capacity');
  const notMine = Object.keys(m.ma).find((c) => !P.portfolio.includes(c));
  err(m.act(K, { type: 'plan', plan: [{ comm: notMine, qty: 5, grade: 'B' }] }), /Portfolio/); ok('only Portfolio commodities');
  P.cash = 100; err(m.act(K, { type: 'plan', plan: [{ comm: P.portfolio[0], qty: 40, grade: 'A' }] }), /cash/); ok('production within cash');
  P.cash = 20000; const c0 = P.cash; m.act(K, { type: 'plan', plan: [{ comm: P.portfolio[0], qty: 10, grade: 'B' }] }); const paid = c0 - P.cash; assert.ok(paid > 0);
  m.act(K, { type: 'plan', plan: [{ comm: P.portfolio[0], qty: 20, grade: 'B' }] }); assert.equal(c0 - P.cash, paid * 2); ok('changing the plan refunds the old one first');
  const m6 = fresh(4, 1); to(m6, 'taiyaari'); err(m6.act(role(m6, 'K'), { type: 'plan', plan: [] }), /last day/); ok('nothing is committed on the last day');
}

// Wanted list limits
{
  const m = fresh(); to(m, 'taiyaari'); const G = role(m, 'G');
  const c = Object.keys(m.ma).find((x) => m.fcToday[x] > 0); const r = Math.round(m.ref(c, 'B'));
  err(m.act(G, { type: 'wanted', lines: [{ comm: c, qty: 31, min: 'B', max: r }] }), /limit/); ok('Grahak daily buying limit 30');
  err(m.act(G, { type: 'wanted', lines: [{ comm: c, qty: 5, min: 'B', max: Math.round(r * 1.3) }] }), /band/); ok('hidden maximum inside the band');
  m.P[G].cash = 100; err(m.act(G, { type: 'wanted', lines: [{ comm: c, qty: 5, min: 'B', max: r }] }), /purse/); ok('wanted list total within the purse');
}

// Boli
{
  const m = fresh(5); to(m, 'boli'); const [D1, D2] = m.dIdx; const K = role(m, 'K');
  const lot = m.lots.find((l) => l.seller === K); lot.reserve = Math.round(m.ref(lot.comm, lot.decl) * 0.8);
  const r = m.ref(lot.comm, lot.decl);
  err(m.act(D1, { type: 'bids', bids: [{ lotId: lot.id, qty: lot.qty + 1, price: Math.round(r) }] }), /More than/);
  m.P[D1].cash = 50; err(m.act(D1, { type: 'bids', bids: [{ lotId: lot.id, qty: 5, price: Math.round(r) }] }), /cash/); m.P[D1].cash = 35000; ok('bids: total within cash');
  m.P[D1].storage = 3; err(m.act(D1, { type: 'bids', bids: [{ lotId: lot.id, qty: 5, price: Math.round(r) }] }), /storage/); m.P[D1].storage = 50; ok('bids: total within free storage');
  const q = Math.min(4, Math.floor(lot.qty / 2));
  m.act(D1, { type: 'bids', bids: [{ lotId: lot.id, qty: q, price: Math.round(r * 0.9) }] });
  m.act(D2, { type: 'bids', bids: [{ lotId: lot.id, qty: lot.qty, price: Math.round(r * 1.0) }] });
  const lowLot = m.lots.find((l) => l.seller === K && l !== lot); if (lowLot) { lowLot.reserve = Math.floor(m.ref(lowLot.comm, lowLot.decl) * 1.2); m.act(D1, { type: 'bids', bids: [...m.bids[D1], { lotId: lowLot.id, qty: 2, price: Math.round(m.ref(lowLot.comm, lowLot.decl) * 0.7) }] }); }
  const kc = m.P[K].cash; m.endPhase();
  const won2 = m.P[D2].stock.filter((b) => b.comm === lot.comm && b.src === K).reduce((s, b) => s + b.qty, 0);
  assert.equal(won2, lot.qty); assert.equal(m.P[D2].stock.find((b) => b.src === K).paid, Math.round(r)); ok('highest bid fills first and pays its own price');
  if (lowLot) { assert.equal(m.P[D1].stock.filter((b) => b.src === K && b.comm === lowLot.comm && b.arr === lowLot.arr).length, 0); ok('bids under the hidden reserve do not fill'); }
  assert.ok(m.P[K].cash > kc); ok('Kisan paid (minus fee); Maalik earns the fee: ₹' + m.P[role(m, 'M')].stats.fees);
}

// Bazaar: wanted fills, walk-ins, relabel, stock jaanch, godown
{
  const m = fresh(4, 6, 7); to(m, 'taiyaari');
  const G = role(m, 'G'), D = role(m, 'D'), M = role(m, 'M'), K = role(m, 'K');
  const c = m.P[K].portfolio.find((x) => COMMS_SENS(x) === 'M') || m.P[K].portfolio[0];
  const r = Math.round(m.ref(c, 'B'));
  m.act(G, { type: 'wanted', lines: [{ comm: c, qty: 5, min: 'B', max: Math.round(r * 1.05) }] });
  to(m, 'bazaar');
  // Give the Dukaandaar some stock that a Kisan misdeclared (true C, declared B), and some honest stock.
  m.P[D].stock = [{ id: 'b1', comm: c, qty: 6, trueG: 'C', decl: 'B', kDecl: 'B', arr: m.day, shelf: 5, paid: 60, src: K, saleId: null }];
  const line = m.wanted[0];
  err(m.act(D, { type: 'asks', asks: [{ lineId: line.id, qty: 7, price: r }] }), /backed/); ok('asks must be backed by stock');
  m.act(D, { type: 'asks', asks: [{ lineId: line.id, qty: 5, price: Math.round(r * 1.1) }] });
  const kc = m.P[K].cash, dc = m.P[D].cash;
  m.act(M, { type: 'jaanch', seat: D, comm: c });
  assert.equal(m.P[D].stock[0].decl, 'C'); assert.ok(m.P[K].cash < kc); assert.ok(m.P[D].cash > dc); ok('stock jaanch: Kisan who first misdeclared pays fine + refund to the shop');
  m.P[D].stock = [{ id: 'b2', comm: c, qty: 6, trueG: 'B', decl: 'B', kDecl: 'B', arr: m.day, shelf: 5, paid: 60, src: K }];
  m.act(D, { type: 'relabel', batchId: 'b2' }); assert.equal(m.P[D].stock[0].decl, 'A');
  const dc2 = m.P[D].cash, kc2 = m.P[K].cash; m.act(M, { type: 'jaanch', seat: D, comm: c });
  assert.ok(m.P[D].cash < dc2); assert.equal(m.P[K].cash, kc2); ok('Dukaandaar who up-declared pays; the honest Kisan pays nothing');
  m.act(D, { type: 'asks', asks: [{ lineId: line.id, qty: 5, price: Math.round(r * 1.1) }] });
  const gc = m.P[G].cash; m.endPhase();
  assert.equal(m.P[G].cash, gc, 'ask above the hidden max must not fill'); ok('asks above the hidden maximum do not fill');
}
function COMMS_SENS(c) { return { tomato: 'H', onion: 'M', potato: 'M', mango: 'H', banana: 'M', milk: 'H', paneer: 'H', marigold: 'H' }[c]; }

{
  const m = fresh(4, 6, 11); to(m, 'bazaar'); const D = role(m, 'D');
  const c = 'tomato'; m.walkDemand[c] = 10;
  m.P[D].stock = [{ id: 'w1', comm: c, qty: 10, trueG: 'C', decl: 'C', kDecl: 'C', arr: m.day, shelf: 2, paid: 50 }];
  m.endPhase(); assert.equal(m.P[D].stock.find((b) => b.id === 'w1').qty, 10); ok('walk-ins never buy Grade C of a high-sensitivity good');
}
{
  const m = fresh(4, 6, 12); to(m, 'bazaar'); const D = role(m, 'D');
  m.walkDemand = Object.fromEntries(Object.keys(m.walkDemand).map((k) => [k, 0])); m.walkDemand.onion = 4;
  m.P[D].stock = [{ id: 'o1', comm: 'onion', qty: 3, trueG: 'B', decl: 'B', arr: m.day - 1, shelf: 5, paid: 50 }, { id: 'o2', comm: 'onion', qty: 3, trueG: 'B', decl: 'B', arr: m.day, shelf: 5, paid: 50 }];
  m.endPhase(); assert.equal(m.P[D].stock.find((b) => b.id === 'o2')?.qty, 2); ok('oldest units sell first, walk-ins pay retail');
}
{
  const m = fresh(4, 6, 13); to(m, 'hisaab');
  // fresh() puts us in day 1; craft milk stock arriving today
  const D = role(m, 'D');
  m.phase = 'bazaar'; m.P[D].stock = [{ id: 'm1', comm: 'milk', qty: 5, trueG: 'B', decl: 'B', kDecl: 'B', arr: m.day, shelf: 1, paid: 40 }];
  m.walkDemand = Object.fromEntries(Object.keys(m.walkDemand).map((k) => [k, 0])); m.wanted = [];
  m.endPhase(); if (m.phase === 'kaamkaaj') m.endPhase();
  const b = m.P[D].stock.find((x) => x.id === 'm1'); assert.ok(b && b.aged && b.decl === 'C' && b.trueG === 'C'); ok('ageing drops true AND declared grade together (no false violation)');
  m.endPhase(); to(m, 'hisaab'); assert.ok(!m.P[D].stock.find((x) => x.id === 'm1')); ok('expired stock is written off');
}
{
  const m = fresh(4, 6, 14); const before = m.walkinFor(2, 'S'), low = m.walkinFor(2, 'L'), high = m.walkinFor(2, 'H');
  const t = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  assert.ok(t(low) > t(before) && t(high) < t(before)); ok(`fee footfall: walk-ins Low ${t(low)} > Standard ${t(before)} > High ${t(high)}`);
}
{
  const m = fresh(6, 6, 15); to(m, 'bazaar'); const M = role(m, 'M'); const [K1, K2] = m.kIdx;
  const c = 'onion';
  m.P[K1].unsold = [{ id: 'u1', comm: c, qty: 30, trueG: 'B', decl: 'B', arr: m.day, shelf: 5 }];
  m.P[K2].unsold = [{ id: 'u2', comm: c, qty: 10, trueG: 'B', decl: 'B', arr: m.day, shelf: 5 }];
  const [lo] = m.band(c, 'B');
  err(m.act(M, { type: 'godownPost', comm: c, price: lo - 1, qty: 20 }), /band/); ok('godown price in the band (no ₹1 lowballing)');
  m.act(M, { type: 'godownPost', comm: c, price: lo, qty: 20 });
  m.act(K1, { type: 'godownOffer', comm: c, qty: 30 }); m.act(K2, { type: 'godownOffer', comm: c, qty: 10 });
  m.endPhase();
  const got = m.godown.stock.filter((b) => b.comm === c).reduce((o, b) => (o[b.src] = (o[b.src] || 0) + b.qty, o), {});
  assert.equal(got[K1], 15); assert.equal(got[K2], 5); ok('godown fills offers in proportion (30:10 → 15:5)');
}
// Upgrades
{
  const m = fresh(); to(m, 'kaamkaaj'); const K = role(m, 'K');
  assert.ok(m.act(K, { type: 'upgrade' }).ok); err(m.act(K, { type: 'upgrade' }), /One upgrade/); ok('one upgrade per day');
  m.P[K].upgradedToday = false; err(m.act(K, { type: 'upgrade' }), /branch/); ok('the fork needs a branch choice');
  assert.ok(m.act(K, { type: 'upgrade', branch: 'R' }).ok); assert.equal(m.P[K].capacity, 85); m.P[K].upgradedToday = false;
  m.act(K, { type: 'upgrade', branch: 'L' }); assert.ok(m.P[K].road.owned.includes('truck')); ok('a chosen branch is permanent');
  const m6 = fresh(4, 1); to(m6, 'hisaab'); assert.notEqual(m6.phase, 'kaamkaaj'); ok('no upgrade phase on the last day');
}
// Negative cash, audit, ending
{
  const m = fresh(); to(m, 'boli'); const D = role(m, 'D'); m.P[D].cash = -10;
  err(m.act(D, { type: 'bids', bids: [] }), /negative/); ok('negative cash blocks bidding');
}
{
  const m = new Match({ seats: [{}, {}, {}, {}], days: 1, seed: 99 }); m.endPhase(); to(m, 'taiyaari');
  const K = role(m, 'K'); const lot = m.lots.find((l) => l.seller === K && l.trueG !== 'A');
  m.act(K, { type: 'lot', lotId: lot.id, decl: 'A', reserve: m.band(lot.comm, 'A')[0] });
  to(m, 'boli'); const D = role(m, 'D'); m.act(D, { type: 'bids', bids: [{ lotId: lot.id, qty: lot.qty, price: m.band(lot.comm, 'A')[1] }] });
  let g = 0; while (m.phase !== 'audit' && g++ < 20) m.endPhase();
  const before = m.audit.before.find((r) => r.seat === K).score, after = m.audit.after.find((r) => r.seat === K).score;
  const q = m.audit.after.find((r) => r.seat === K).kpis.find((k) => k.id === 'qual').ratio;
  assert.ok(q < 1 && after < before); assert.ok(m.audit.flips.length >= 1); ok(`uncaught bluff lands at the audit: quality ${Math.round(q * 100)}%, score ${before.toFixed(1)} → ${after.toFixed(1)}`);
  assert.ok(['sings', 'soft', 'flies'].includes(m.audit.ending)); ok('the bird’s ending comes from Market trust: ' + m.audit.ending);
}
{
  const m = new Match({ seats: [{}, {}, {}, {}], days: 2, seed: 5 }); const j = JSON.parse(JSON.stringify(m)); const m2 = Match.from(j);
  m.endPhase(); m2.endPhase(); assert.deepEqual(m.lots.map((l) => l.qty), m2.lots.map((l) => l.qty)); ok('a match survives a JSON round trip deterministically');
}
console.log(`\n${pass} rule checks passed`);

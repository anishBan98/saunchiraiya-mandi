// Whole seasons, end to end, many ways: every table size, every season length, every bot temperament,
// players who never touch anything, players who mash random buttons, and a save/load between every phase.
// Run with coverage:  node --test --experimental-test-coverage scripts/test-season.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../public/js/core/engine.js';
import { GRADES, COMM_IDS } from '../public/js/data.js';

const PLAY = ['taiyaari', 'boli', 'bazaar', 'kaamkaaj'];
const ORDER = ['reveal', 'khabar', 'taiyaari', 'boli', 'bazaar', 'kaamkaaj', 'hisaab'];
const endings = new Set(), champs = new Set(), branches = new Set();

function walkNum(o, path, out) {
  if (typeof o === 'number') { if (!Number.isFinite(o)) out.push(path); return; }
  if (!o || typeof o !== 'object') return;
  for (const [k, v] of Object.entries(o)) walkNum(v, path + '.' + k, out);
}
function invariants(m, tag) {
  const bad = [];
  m.P.forEach((P, i) => {
    walkNum({ cash: P.cash, start: P.start, capacity: P.capacity, storage: P.storage, limit: P.limit }, `P${i}`, bad);
    for (const b of P.stock || []) { assert.ok(b.qty >= 0, `${tag}: negative stock`); walkNum(b, `P${i}.stock`, bad); }
  });
  for (const l of m.lots) { assert.ok(l.qty >= 0, `${tag}: negative lot`); walkNum({ qty: l.qty, reserve: l.reserve }, 'lot', bad); }
  for (const b of m.godown.stock) assert.ok(b.qty >= 0, `${tag}: negative godown stock`);
  assert.deepEqual(bad, [], `${tag}: non-finite numbers at ${bad.join(', ')}`);
}
function viewsOk(m, tag) {
  for (let s = 0; s < m.n; s++) {
    const v = m.view(s); const bad = []; walkNum(v.me, 'me', bad);
    assert.deepEqual(bad, [], `${tag}: seat ${s} view has non-finite ${bad.join(', ')}`);
    assert.equal(v.me.seat, s);
  }
}
function season(m, step, { roundTrip = false } = {}) {
  let guard = 0, last = -1, seen = [];
  while (m.phase !== 'report' && guard++ < 400) {
    const tag = `n${m.n} d${m.days} day${m.day} ${m.phase}`;
    if (m.phase !== 'audit') { const k = ORDER.indexOf(m.phase); assert.ok(k >= 0, 'unknown phase ' + m.phase); }
    seen.push(m.phase);
    step(m);
    invariants(m, tag); viewsOk(m, tag);
    if (roundTrip) m = Match.from(JSON.parse(JSON.stringify(m)));
    m.endPhase();
    assert.ok(m.day >= last, 'days only move forward'); last = m.day;
  }
  assert.equal(m.phase, 'report', 'season reaches the report');
  const a = m.audit; assert.ok(['sings', 'soft', 'flies'].includes(a.ending));
  assert.equal(a.after.length, m.n); assert.ok(a.after.every((r) => Number.isFinite(r.score)));
  endings.add(a.ending); champs.add(m.P[a.champion].role);
  m.P.forEach((P) => P.road?.branch && branches.add(P.role + ':' + P.road.branch));
  viewsOk(m, 'report');
  return { m, seen };
}
const bots = (styles) => (m) => { if (PLAY.includes(m.phase)) m.P.forEach((_, i) => m.runBots([i], styles)); };

test('bot seasons: 4, 5, 6 players × 1, 3, 6 days × every temperament', () => {
  const temps = { cautious: ['cautious'], balanced: ['balanced'], sharp: ['sharp'], mixed: ['cautious', 'balanced', 'sharp'] };
  let runs = 0;
  for (const n of [4, 5, 6]) for (const days of [1, 3, 6]) for (const [name, t] of Object.entries(temps)) for (let seed = 1; seed <= 3; seed++) {
    const m = new Match({ seats: Array.from({ length: n }, () => ({})), days, seed: seed * 97 + n * 7 + days });
    const styles = Array.from({ length: n }, (_, i) => t[i % t.length]);
    const { seen } = season(m, bots(styles));
    assert.equal(seen.filter((p) => p === 'khabar').length, days, `${name}: one khabar per day`);
    runs++;
  }
  console.log(`  ${runs} bot seasons · endings ${[...endings].join('/')} · champions ${[...champs].join('/')}`);
});

test('nobody touches anything: autopilot carries an idle table to the end', () => {
  for (const n of [4, 6]) for (const days of [1, 6]) {
    const m = new Match({ seats: Array.from({ length: n }, () => ({})), days, seed: 5 + n + days });
    const { m: end } = season(m, () => {});
    assert.ok(end.P.every((P) => Number.isFinite(P.cash)));
  }
});

test('one human, the rest bots: each role played by autopilot while bots trade around it', () => {
  for (const r of ['K', 'D', 'G', 'M']) {
    const m = new Match({ seats: Array.from({ length: 5 }, () => ({})), days: 3, seed: 300 + r.charCodeAt(0) });
    const me = m.P.find((P) => P.role === r).seat;
    season(m, (mm) => { if (PLAY.includes(mm.phase)) mm.P.forEach((_, i) => i !== me && mm.runBots([i], ['balanced'])); });
  }
});

test('save and load between every phase (how rooms keep a game) gives the same season', () => {
  const play = (rt) => { const m = new Match({ seats: Array.from({ length: 5 }, () => ({})), days: 3, seed: 4242 }); return season(m, bots(['sharp', 'balanced', 'cautious']), { roundTrip: rt }).m; };
  const a = play(false), b = play(true);
  assert.deepEqual(a.audit.after.map((r) => [r.seat, r.score]), b.audit.after.map((r) => [r.seat, r.score]));
  assert.equal(a.audit.ending, b.audit.ending);
});

// Random button mashing: every action type, from every seat, in every phase, with sane and silly values.
function junk(R) { const v = [NaN, -5, 0, 1e9, '12', 'abc', null, undefined, Infinity, -0.5, 3.7]; return v[Math.floor(R() * v.length)]; }
function randomAct(m, seat, R) {
  const pick = (a) => a.length ? a[Math.floor(R() * a.length)] : undefined;
  const silly = R() < 0.3;
  const num = (good) => silly ? junk(R) : good;
  const lot = pick(m.lots); const line = pick(m.wanted); const comm = R() < 0.1 ? 'unobtainium' : pick(m.active);
  const ref = (c, g = 'B') => (m.active.includes(c) && GRADES.includes(g) ? m.ref(c, g) : 10);
  const types = ['ready', 'lot', 'plan', 'fee', 'jaanch', 'wanted', 'bids', 'asks', 'relabel', 'godownPost', 'godownOffer', 'upgrade', 'nonsense'];
  const t = pick(types);
  const P = m.P[seat];
  switch (t) {
    case 'ready': return { type: t, value: R() < 0.7 };
    case 'lot': { const own = pick(m.lots.filter((l) => l.seller === seat)) || lot; const g = pick(GRADES); return { type: t, lotId: own?.id, decl: R() < 0.1 ? 'Z' : g, reserve: num(own ? ref(own.comm, g) * (0.6 + R() * 0.5) : 5) }; }
    case 'plan': return { type: t, plan: (P.portfolio || COMM_IDS).slice(0, 3).map((c) => ({ comm: R() < 0.1 ? pick(COMM_IDS) : c, qty: num(Math.floor(R() * 40)), grade: pick([...GRADES, 'Q']) })) };
    case 'fee': return { type: t, level: pick(['L', 'S', 'H', 'X']) };
    case 'jaanch': return R() < 0.5 ? { type: t, lotId: lot?.id } : { type: t, seat: num(pick([...m.dIdx, m.mSeat, 99])), comm };
    case 'wanted': return { type: t, lines: Array.from({ length: 1 + Math.floor(R() * 4) }, () => { const c = pick(m.active); const g = pick(GRADES); return { comm: R() < 0.05 ? 'x' : c, qty: num(Math.floor(R() * 12)), min: g, max: num(ref(c, g) * (0.7 + R() * 0.5)) }; }) };
    case 'bids': return { type: t, bids: m.lots.slice(0, 4).map((l) => ({ lotId: R() < 0.05 ? 'nope' : l.id, qty: num(Math.floor(R() * l.qty + 1)), price: num(ref(l.comm, l.decl) * (0.7 + R() * 0.5)) })) };
    case 'asks': return { type: t, asks: m.wanted.slice(0, 4).map((w) => ({ lineId: w.id, qty: num(Math.floor(R() * 10)), price: num(ref(w.comm, w.min) * (0.7 + R() * 0.5)) })) };
    case 'relabel': return { type: t, batchId: pick(P.stock || [])?.id };
    case 'godownPost': return { type: t, comm, qty: num(Math.floor(R() * 30)), price: num(ref(comm) * (0.7 + R() * 0.5)) };
    case 'godownOffer': return { type: t, comm, qty: num(Math.floor(R() * 30)) };
    case 'upgrade': return { type: t, branch: pick(['L', 'R', undefined, 'zz']) };
    default: return { type: t };
  }
}
test('button mashing: 60 seasons of random and malformed actions never break a game', () => {
  let acts = 0, oks = 0;
  for (let r = 0; r < 60; r++) {
    const n = 4 + (r % 3), days = [1, 3, 6][r % 3];
    const m = new Match({ seats: Array.from({ length: n }, () => ({})), days, seed: 9000 + r });
    let rs = 1234 + r; const R = () => ((rs = (rs * 1103515245 + 12345) >>> 0) / 4294967296);
    season(m, (mm) => {
      const k = mm.phase === 'audit' ? 4 : 14;
      for (let i = 0; i < k; i++) {
        const seat = Math.floor(R() * mm.n); const a = randomAct(mm, seat, R);
        let res; assert.doesNotThrow(() => { res = mm.act(seat, a); }, `act ${a.type} threw`);
        assert.ok(res && (res.ok || typeof res.err === 'string'), `act ${a.type} returned ${JSON.stringify(res)}`);
        acts++; if (res.ok) oks++;
      }
      if (R() < 0.5 && PLAY.includes(mm.phase)) mm.runBots([Math.floor(R() * mm.n)], ['sharp']);
    });
  }
  console.log(`  ${acts} random actions · ${oks} accepted · ${acts - oks} refused cleanly`);
});

test('every ending, every champion role and both road branches show up across the seasons', () => {
  // Push the table to the extremes so each ending is reached on purpose.
  const honest = new Match({ seats: Array.from({ length: 4 }, () => ({})), days: 3, seed: 77 });
  season(honest, bots(['cautious']));
  const cheats = new Match({ seats: Array.from({ length: 4 }, () => ({})), days: 6, seed: 78 });
  season(cheats, (m) => {
    if (m.phase === 'taiyaari') for (const k of m.kIdx) for (const l of m.lots.filter((x) => x.seller === k)) {
      if (l.trueG !== 'A' && !l.jaanch) m.act(k, { type: 'lot', lotId: l.id, decl: 'A', reserve: m.band(l.comm, 'A')[0] });
    }
    if (m.phase === 'bazaar') for (const d of m.dIdx) for (const b of m.P[d].stock) for (let i = 0; i < 2; i++) m.act(d, { type: 'relabel', batchId: b.id });
    if (PLAY.includes(m.phase)) m.P.forEach((P, i) => P.role !== 'M' && m.phase !== 'taiyaari' && m.runBots([i], ['sharp']));
  });
  console.log(`  endings ${[...endings].sort().join(', ')} · champions ${[...champs].sort().join(', ')} · branches ${[...branches].sort().join(', ')}`);
  assert.ok(endings.has('sings') && endings.has('flies'), 'both the singing and the flying ending are reachable');
  assert.ok(champs.size >= 3, 'at least three different roles can win');
});

test('every road, both branches, built to the end (upgrades change the numbers they promise)', () => {
  for (const branch of ['L', 'R']) {
    const m = new Match({ seats: Array.from({ length: 6 }, () => ({})), days: 6, seed: 61 + branch.charCodeAt(0) });
    season(m, (mm) => {
      if (mm.phase === 'kaamkaaj') mm.P.forEach((P, i) => {
        P.cash += 50000; P.start += 50000;
        const r = mm.act(i, { type: 'upgrade', branch: 'zz' });
        if (r.err) assert.doesNotMatch(r.err, /undefined|properties/, 'bad branch gets a readable refusal');
        mm.act(i, { type: 'upgrade', branch });
        assert.ok(mm.act(i, { type: 'upgrade', branch }).err, 'one upgrade per day');
      });
      if (PLAY.includes(mm.phase)) mm.P.forEach((_, i) => mm.runBots([i], ['balanced']));
      if (mm.phase === 'taiyaari') { const M = mm.mSeat; const l = mm.lots.find((x) => !x.jaanch); if (l) mm.act(M, { type: 'jaanch', lotId: l.id }); }
    });
    const roadDone = m.P.filter((P) => P.road.pos >= 4).length;
    assert.ok(roadDone >= 4, `most players finish their road on branch ${branch} (${roadDone})`);
    assert.ok(m.P.some((P) => P.road.owned.length >= 5));
  }
});

test('a broke Kisan still gets a sensible opening plan, and timers scale', () => {
  const m = new Match({ seats: Array.from({ length: 4 }, () => ({})), days: 3, seed: 3, timerScale: 0.5 });
  const K = m.P[m.kIdx[0]]; K.cash = 40;
  const plan = m.defaultPlan(K, 2); assert.ok(m.planCost(K, plan, 2) <= 40);
  assert.ok(m.phaseSecs('boli') > 0 && m.phaseSecs('nope') === 10);
});

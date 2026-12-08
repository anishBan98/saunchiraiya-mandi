// Saunchiraiya Mandi rules engine (rulebook v2.0). Pure and deterministic given a seed and inputs.
import {
  COMMS, COMM_IDS, GRADES, MULT, PCOST, BAND, FEES, FOOTFALL, ROLE_TABLE, ROLE_INFO,
  PORTFOLIOS, SCENARIO, EVENTS, ROADS, BENCH, PHASES, UPKEEP,
} from '../data.js';
import { botAct } from './bots.js';

// mulberry32, with its state kept on the match so a match survives JSON round trips.
function nextRand(m) {
  let a = m.rs | 0; a = (a + 0x6D2B79F5) | 0; m.rs = a;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const gi = (g) => GRADES.indexOf(g);
const down = (g) => GRADES[Math.max(0, gi(g) - 1)];
const r0 = (x) => Math.round(x);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sum = (a, f = (x) => x) => a.reduce((s, x) => s + f(x), 0);

export const PHASE_IDS = PHASES.map((p) => p.id);

export class Match {
  constructor({ seats, days = 6, seed = Date.now() & 0xffffffff, timerScale = 1 }) {
    this.seed = seed;
    this.rs = seed >>> 0;
    this.days = days;
    this.timerScale = timerScale;
    this.n = seats.length;
    this.peakDay = days >= 5 ? 5 : days >= 2 ? days - 1 : 1;
    this.day = 0;
    this.phase = 'reveal';
    this.seq = 1;
    this.feed = [];
    this.jaanchLog = [];
    this.sales = [];
    this.reports = {};
    this.history = [];
    this.lastFilledAsk = {};
    this.over = false;

    // Deal roles at random, once (E24).
    const roles = this.shuffle([...ROLE_TABLE[this.n]]);
    this.P = seats.map((s, i) => this.initPlayer(i, roles[i], s));
    this.dIdx = this.P.filter((p) => p.role === 'D').map((p) => p.seat);
    this.kIdx = this.P.filter((p) => p.role === 'K').map((p) => p.seat);
    this.gSeat = this.P.find((p) => p.role === 'G').seat;
    this.mSeat = this.P.find((p) => p.role === 'M').seat;

    // Scenario: portfolios first, then the commodities that trade this season.
    this.assignPortfolios();
    const act = new Set(this.kIdx.flatMap((k) => this.P[k].portfolio));
    const target = act.size + 1; // one extra commodity that only NPC farmers bring
    for (const c of this.shuffle([...COMM_IDS])) if (act.size < target) act.add(c);
    this.active = COMM_IDS.filter((c) => act.has(c));
    const ev = (k) => this.shuffle([...EVENTS[k]]).slice(0, 2);
    let evs = [...ev('positive'), ...ev('negative'), ...ev('mixed')];
    evs = this.shuffle(evs);
    // Day 1 gets a gentle opening: put a positive card first if one is drawn.
    const pos = evs.findIndex((e) => EVENTS.positive.includes(e));
    if (pos > 0) [evs[0], evs[pos]] = [evs[pos], evs[0]];
    this.events = evs.slice(0, Math.max(days, 1));
    this.basket = this.makeBasket();
    this.P[this.gSeat].basket = this.basket;

    this.fee = 'S';
    this.nextFee = 'S';
    this.godown = { stock: [], cap: 40 };
    this.lots = [];
    this.wanted = [];
    this.bids = {};
    this.asks = {};
    this.godownPost = {};
    this.godownOffers = {};
    this.walkDemand = {};
    this.demandTotals = { walk: 0, ess: 0 };
    this.supplied = 0;

    // Day 1 production committed at setup (a sensible opening plan the Kisan can see).
    for (const k of this.kIdx) {
      const P = this.P[k];
      P.plan = this.defaultPlan(P, 1);
      this.payPlan(P, P.plan, 1);
    }
  }

  R() { return nextRand(this); }
  static from(json) { return Object.setPrototypeOf(json, Match.prototype); }
  toJSON() { return { ...this }; }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  id() { return 'x' + (this.seq++).toString(36); }
  log(text, kind = 'info', extra = {}) { this.feed.push({ day: this.day, phase: this.phase, text, kind, ...extra }); if (this.feed.length > 200) this.feed.shift(); }
  report(seat, text, tone = 'n') { (this.reports[seat] ||= []).push({ day: this.day, text, tone }); }

  initPlayer(seat, role, s) {
    const start = ROLE_INFO[role].start;
    const P = {
      seat, role, start, cash: start, road: { pos: 0, branch: null, owned: [] }, upgradedToday: false,
      ready: false, touched: {}, stats: {},
    };
    if (role === 'K') {
        P.portfolio = null; P.capacity = 60; P.yardCap = 30; P.yard = []; P.plan = []; P.planFor = 1;
      P.stats = { produced: 0, sold: 0, soldValue: 0 };
      P.transport = 3; P.prodCut = 0; P.lastReserve = 0.75;
    }
    if (role === 'D') { P.storage = 50; P.cold = 0; P.stock = []; P.transport = 2; P.stats = { acquired: 0, soldFresh: 0, finalSold: 0, wonToday: 0, expired: 0 }; }
    if (role === 'G') { P.limit = 30; P.pantry = []; P.lastMax = {}; P.stats = { spent: 0 }; }
    if (role === 'M') { P.jaanchPerDay = 2; P.jaanchLeft = 2; P.stats = { fees: 0, gBuy: 0, gSell: 0, upkeep: 0 }; }
    return P;
  }

  assignPortfolios() {
    const ks = this.kIdx;
    let cards;
    if (ks.length === 2) cards = [PORTFOLIOS[0], PORTFOLIOS[1]];
    else cards = [PORTFOLIOS[Math.floor(this.R() * PORTFOLIOS.length)]];
    ks.forEach((k, i) => { this.P[k].portfolio = [...cards[i]]; });
  }

  // ---------- Scenario ----------
  makeBasket() {
    const ess = [], opt = [];
    const pool = this.active;
    for (let d = 1; d <= this.days; d++) {
      const peak = d === this.peakDay;
      const nLines = peak ? 4 : 3;
      const picks = this.shuffle([...pool]).slice(0, nLines);
      let aLines = 0;
      for (const c of picks) {
        const q = peak ? 6 + Math.floor(this.R() * 4) : 4 + Math.floor(this.R() * 4);
        let min = 'B';
        if (COMMS[c].sens === 'M' && this.R() < 0.4) min = 'C';
        if (peak && this.days >= 3 && aLines === 0 && this.R() < 0.3) { min = 'A'; aLines++; }
        ess.push({ id: this.id(), comm: c, qty: q, min, due: d });
      }
    }
    const nOpt = Math.max(2, Math.round(8 * this.days / 6));
    for (let i = 0; i < nOpt; i++) {
      const c = pool[Math.floor(this.R() * pool.length)];
      opt.push({ id: this.id(), comm: c, qty: 4 + Math.floor(this.R() * 3), weight: 1 + Math.floor(this.R() * 3) });
    }
    return { ess, opt };
  }

  ev(d = this.day) { return this.events[(d - 1) % this.events.length] || { fx: {} }; }

  walkinFor(d, feeLevel) {
    const ev = this.ev(d).fx;
    let total = 40 * this.dIdx.length * (d === this.peakDay ? 1.5 : 1) * FOOTFALL[feeLevel] * (ev.walkin || 1);
    if (this.P[this.mSeat].road.owned.includes('sheds')) total *= 1.1;
    const out = Object.fromEntries(COMM_IDS.map((c) => [c, 0]));
    const W = sum(this.active, (c) => COMMS[c].w);
    for (const c of this.active) {
      let w = COMMS[c].w / W * total;
      if (SCENARIO.outSeason.includes(c)) w *= 1.1;
      if (ev.demand && ev.demand[c]) w *= ev.demand[c];
      out[c] = r0(w);
    }
    return out;
  }
  essDue(d) {
    const o = Object.fromEntries(COMM_IDS.map((c) => [c, 0]));
    for (const l of this.basket.ess) if (l.due === d) o[l.comm] += l.qty;
    return o;
  }
  npcFor(d) {
    const ev = this.ev(d).fx;
    const total = 10 * (this.dIdx.length - this.kIdx.length + 1) * (ev.npc || 1);
    const fc = this.forecast(d, this.fee);
    const top = this.active.slice().sort((a, b) => fc[b] - fc[a]).slice(0, 2);
    const out = {};
    for (const c of top) {
      let q = total / 2;
      if (SCENARIO.inSeason.includes(c)) q *= 1.5;
      if (SCENARIO.outSeason.includes(c)) q *= 0.5;
      if (ev.npcCat && ev.npcCat[COMMS[c].cat] != null) q *= ev.npcCat[COMMS[c].cat];
      if (ev.npcComm && ev.npcComm[c] != null) q *= ev.npcComm[c];
      q = r0(q);
      if (q > 0) out[c] = q;
    }
    return out;
  }
  forecast(d, feeLevel) {
    if (d > this.days) return Object.fromEntries(COMM_IDS.map((c) => [c, 0]));
    const w = this.walkinFor(d, feeLevel), e = this.essDue(d);
    return Object.fromEntries(COMM_IDS.map((c) => [c, w[c] + e[c]]));
  }
  ref(c, g = 'B', d = this.day) { return COMMS[c].base * MULT[g] * (this.ma?.[c] ?? 1); }
  band(c, g = 'B') { const r = this.ref(c, g); return [Math.ceil(r * BAND[0]), Math.floor(r * BAND[1])]; }
  inBand(c, g, p) { const [a, b] = this.band(c, g); return p >= a && p <= b; }
  retail(c, g) { return 1.25 * this.ref(c, g); }

  // ---------- Kisan helpers ----------
  prodCost(P, c, g) {
    let share = PCOST[g] - P.prodCut;
    if (g === 'A' && P.road.owned.includes('inputs')) share = 0.60 - P.prodCut;
    return COMMS[c].base * share;
  }
  transportK(P) { return Math.max(0, (P.road.owned.includes('truck') ? 1 : 3) - (this.roadsBuilt() ? 1 : 0)); }
  transportD(P) { return Math.max(0, (P.road.owned.includes('pass') ? 1 : 2) - (this.roadsBuilt() ? 1 : 0)); }
  roadsBuilt() { return this.P[this.mSeat].road.owned.includes('roads'); }
  evTransport(d = this.day) { return this.ev(d).fx.transport || 1; }
  planCost(P, plan, d) {
    return sum(plan, (l) => l.qty * (this.prodCost(P, l.comm, l.grade) + this.transportK(P) * this.evTransport(d)));
  }
  payPlan(P, plan, forDay) {
    const cost = r0(this.planCost(P, plan, forDay));
    P.cash -= cost; P.plan = plan; P.planFor = forDay; P.planPaid = cost;
  }
  defaultPlan(P, d) {
    const fc = this.forecast(d, this.nextFee);
    const share = 1 / Math.max(1, this.kIdx.length);
    const plan = [];
    let room = P.capacity;
    for (const c of P.portfolio) {
      const q = Math.min(room, Math.max(0, r0(fc[c] * share * 0.85 / 2) * 2));
      if (q > 0) { plan.push({ comm: c, qty: q, grade: 'B' }); room -= q; }
    }
    // keep within cash
    while (plan.length && this.planCost(P, plan, d) > Math.max(0, P.cash)) {
      const big = plan.reduce((a, b) => (a.qty > b.qty ? a : b)); big.qty = Math.floor(big.qty * 0.8);
      if (big.qty < 2) plan.splice(plan.indexOf(big), 1);
    }
    return plan;
  }

  // ---------- Day flow ----------
  phaseSecs(id) {
    const p = PHASES.find((x) => x.id === id);
    return Math.round((p ? p.secs : 20) * this.timerScale);
  }

  beginDay() {
    this.day += 1;
    const d = this.day;
    this.phase = 'khabar';
    this.fee = this.nextFee;
    this.ma = null;
    for (const P of this.P) {
      P.upgradedToday = false; P.ready = false; P.touched = {};
      if (P.role === 'D') P.stats.wonToday = 0;
      if (P.role === 'M') { P.jaanchLeft = P.jaanchPerDay; P.dayStart = { fees: P.stats.fees, gBuy: P.stats.gBuy, gSell: P.stats.gSell, cash: P.cash }; }
    }
    this.lots = []; this.bids = {}; this.asks = {}; this.wanted = []; this.godownPost = {}; this.godownOffers = {};
    this.jaanchToday = [];

    // Arrivals: Kisan production for today forms one lot per commodity.
    const arrivals = Object.fromEntries(COMM_IDS.map((c) => [c, 0]));
    for (const k of this.kIdx) {
      const P = this.P[k];
      if (P.planFor === d) {
        for (const l of P.plan) {
          if (l.qty <= 0) continue;
          const shelf = COMMS[l.comm].shelf + (P.road.owned.includes('shade') ? 1 : 0);
          this.lots.push({ id: this.id(), seller: k, comm: l.comm, qty: l.qty, trueG: l.grade, decl: l.grade, reserve: null, arr: d, shelf,
            seal: P.road.owned.includes('certified'), jaanch: null, yard: false });
          P.stats.produced += l.qty; arrivals[l.comm] += l.qty; this.supplied += l.qty;
        }
        P.lastPlan = P.plan; P.plan = []; P.planFor = d + 1; P.planPaid = 0;
      }
      // Yard units go back to the Boli as their own lots.
      for (const b of P.yard) {
        this.lots.push({ id: this.id(), seller: k, comm: b.comm, qty: b.qty, trueG: b.trueG, decl: b.trueG, reserve: null, arr: b.arr, shelf: b.shelf,
          seal: P.road.owned.includes('certified'), jaanch: null, yard: true, aged: b.aged });
      }
      P.yard = [];
    }
    // NPC lots
    const npc = this.npcFor(d);
    for (const [c, q] of Object.entries(npc)) {
      this.lots.push({ id: this.id(), seller: 'npc', comm: c, qty: q, trueG: 'B', decl: 'B', reserve: 'floor', arr: d, shelf: COMMS[c].shelf, seal: false, jaanch: null, npc: true });
      arrivals[c] += q; this.supplied += q;
    }
    // Aaj ka bhaav
    const fc = this.forecast(d, this.fee);
    this.ma = {};
    for (const c of COMM_IDS) {
      const F = fc[c], S = arrivals[c];
      const raw = F > 0 ? 1 + 0.5 * (F - S) / F : 1;
      this.ma[c] = clamp(raw * (this.ev(d).fx.price?.[c] || 1), 0.75, 1.35);
    }
    for (const l of this.lots) if (l.reserve === 'floor') l.reserve = Math.ceil(this.ref(l.comm, 'B') * BAND[0]);
    this.walkDemand = this.walkinFor(d, this.fee);
    this.demandTotals.walk += sum(Object.values(this.walkDemand));
    this.demandTotals.ess += sum(Object.values(this.essDue(d)));
    this.arrivals = arrivals;
    this.fcToday = fc;
    this.fcTomorrow = this.forecast(d + 1, this.nextFee);

    // The bird's dawn song from yesterday's public jaanch results.
    const y = this.jaanchLog.filter((j) => j.day === d - 1);
    this.bird = { song: y.length === 0 ? 'hum' : y.some((j) => j.caught) ? 'silent' : 'sing', feathers: this.feathers(), perch: this.leader?.() ?? null };
    const ev = this.ev(d);
    this.log(`${ev.reader}: “${ev.line}”`, 'khabar');

    // Default reserves for Kisan lots (repeat yesterday's share of reference)
    for (const l of this.lots) if (l.seller !== 'npc') l.reserve = r0(this.ref(l.comm, l.decl) * this.P[l.seller].lastReserve);
    // Default wanted list (autopilot style): unmet essentials due today.
    this.setDefaultWanted();
  }

  setDefaultWanted() {
    const G = this.P[this.gSeat];
    this.wanted = this.autoWanted(G, 1.1);
  }
  autoWanted(G, maxShare) {
    const d = this.day;
    const unmet = this.unmetEssentials(G).filter((l) => l.due === d);
    const lines = [];
    let qtyLeft = G.limit, purse = Math.max(0, G.cash);
    for (const l of unmet) {
      const max = Math.min(Math.floor(this.ref(l.comm, l.min) * BAND[1]), G.lastMax[l.comm] ? r0(G.lastMax[l.comm] * this.ma[l.comm]) : r0(this.ref(l.comm, l.min) * maxShare));
      const m = clamp(max, Math.ceil(this.ref(l.comm, l.min) * BAND[0]), Math.floor(this.ref(l.comm, l.min) * BAND[1]));
      const q = Math.min(l.need, qtyLeft, Math.floor(purse / m));
      if (q <= 0) continue;
      lines.push({ id: this.id(), comm: l.comm, qty: q, min: l.min, max: m, filled: 0, essId: l.id });
      qtyLeft -= q; purse -= q * m;
    }
    return lines;
  }

  unmetEssentials(G) {
    const res = this.evalBasket(G, this.days, false, true);
    return res.lines.filter((l) => l.need > 0);
  }

  // ---------- Actions ----------
  act(seat, a) {
    const P = this.P[seat];
    if (!P) return { err: 'No seat' };
    if (this.over && a.type !== 'ready') return { err: 'The season is over' };
    const ph = this.phase;
    const need = (phase, role) => {
      if (phase && (Array.isArray(phase) ? !phase.includes(ph) : ph !== phase)) throw new Error(`Too late for that: the mandi has moved on to ${({ reveal: 'the deal', khabar: 'Khabar', taiyaari: 'Taiyaari', boli: 'the Boli', bazaar: 'the Bazaar', kaamkaaj: 'Kaam-kaaj', hisaab: 'Hisaab', audit: 'the Night of the Ledger', report: 'the report' })[ph] || ph}.`);
      if (role && !role.includes(P.role)) throw new Error('Not your role');
    };
    try {
      switch (a.type) {
        case 'ready': P.ready = !!a.value; return { ok: true };
        case 'lot': {
          need('taiyaari', 'K');
          const l = this.lots.find((x) => x.id === a.lotId && x.seller === seat); if (!l) throw new Error('No such lot');
          if (!GRADES.includes(a.decl)) throw new Error('Bad grade');
          if (l.jaanch && a.decl !== l.decl) throw new Error('This lot has been inspected: its grade is locked');
          if (P.road.owned.includes('certified') && gi(a.decl) > gi(l.trueG)) throw new Error('Certified farms cannot declare above the true grade');
          const res = r0(+a.reserve);
          if (!this.inBand(l.comm, a.decl, res)) throw new Error('Reserve must sit inside the Fair Price Band');
          l.decl = a.decl; l.reserve = res; P.touched.lots = true;
          P.lastReserve = res / this.ref(l.comm, a.decl);
          return { ok: true };
        }
        case 'plan': {
          need(['taiyaari', 'boli', 'bazaar'], 'K');
          if (this.day >= this.days) throw new Error('Nothing is committed on the last day');
          if (P.cash < 0) throw new Error('Cash is negative: production is blocked');
          const plan = (a.plan || []).map((l) => ({ comm: l.comm, qty: Math.max(0, Math.floor(+l.qty || 0)), grade: l.grade })).filter((l) => l.qty > 0);
          for (const l of plan) { if (!P.portfolio.includes(l.comm)) throw new Error(COMMS[l.comm]?.name + ' is not on your Portfolio card'); if (!GRADES.includes(l.grade)) throw new Error('Bad grade'); }
          if (sum(plan, (l) => l.qty) > P.capacity) throw new Error(`Capacity is ${P.capacity} units`);
          const refund = P.planFor === this.day + 1 ? (P.planPaid || 0) : 0;
          const cost = r0(this.planCost(P, plan, this.day + 1));
          if (cost > P.cash + refund) throw new Error('Not enough cash for this production');
          P.cash += refund; this.payPlan(P, plan, this.day + 1); P.touched.plan = true;
          return { ok: true };
        }
        case 'fee': { need('taiyaari', 'M'); if (!FEES[a.level]) throw new Error('Bad fee'); this.nextFee = a.level; P.touched.fee = true; this.fcTomorrow = this.forecast(this.day + 1, this.nextFee); return { ok: true }; }
        case 'jaanch': {
          need(['taiyaari', 'bazaar'], 'M');
          if (P.jaanchLeft <= 0) throw new Error('No jaanch left today');
          if (ph === 'taiyaari') {
            const l = this.lots.find((x) => x.id === a.lotId); if (!l) throw new Error('Pick a lot');
            if (l.jaanch) throw new Error('Already inspected');
            P.jaanchLeft--; this.inspectLot(l, true);
          } else {
            const tgt = +a.seat; const comm = a.comm;
            if (!(this.dIdx.includes(tgt) || tgt === this.mSeat)) throw new Error('Pick a dukaan or the godown');
            P.jaanchLeft--; this.inspectStock(tgt, comm);
          }
          return { ok: true };
        }
        case 'wanted': {
          need('taiyaari', 'G');
          const lines = (a.lines || []).map((l) => ({ id: this.id(), comm: l.comm, qty: Math.floor(+l.qty || 0), min: l.min || 'B', max: r0(+l.max), filled: 0 })).filter((l) => l.qty > 0);
          if (P.cash <= 0 && lines.length) throw new Error('Purse is empty');
          for (const l of lines) {
            if (!COMMS[l.comm]) throw new Error('Unknown commodity');
            if (!this.inBand(l.comm, l.min, l.max)) throw new Error(`${COMMS[l.comm].name}: hidden maximum must sit in the band`);
          }
          if (sum(lines, (l) => l.qty) > P.limit) throw new Error(`Daily buying limit is ${P.limit} units`);
          if (sum(lines, (l) => l.qty * l.max) > P.cash) throw new Error('Lines add up to more than your purse');
          this.wanted = lines; P.touched.wanted = true;
          for (const l of lines) P.lastMax[l.comm] = l.max / this.ma[l.comm];
          return { ok: true };
        }
        case 'bids': {
          need('boli', 'D');
          if (P.cash < 0) throw new Error('Cash is negative: bidding is blocked');
          const bids = (a.bids || []).map((b) => ({ lotId: b.lotId, qty: Math.floor(+b.qty || 0), price: r0(+b.price) })).filter((b) => b.qty > 0);
          for (const b of bids) {
            const l = this.lots.find((x) => x.id === b.lotId); if (!l) throw new Error('Lot gone');
            if (b.qty > l.qty) throw new Error('More than the lot holds');
            if (!this.inBand(l.comm, l.decl, b.price)) throw new Error(`${COMMS[l.comm].name}: bid must sit in the band`);
          }
          if (sum(bids, (b) => b.qty * b.price) > P.cash) throw new Error('Your bids add up to more than your cash');
          if (sum(bids, (b) => b.qty) > this.freeStorage(P)) throw new Error(`Free storage is ${this.freeStorage(P)} units`);
          this.bids[seat] = bids; P.touched.bids = true;
          return { ok: true };
        }
        case 'asks': {
          need('bazaar', ['D', 'M']);
          const asks = (a.asks || []).map((x) => ({ lineId: x.lineId, qty: Math.floor(+x.qty || 0), price: r0(+x.price) })).filter((x) => x.qty > 0);
          const stock = P.role === 'D' ? P.stock : this.godown.stock.filter((b) => b.arr2 == null || b.arr2 < this.day);
          const promised = {};
          for (const x of asks) {
            const l = this.wanted.find((w) => w.id === x.lineId); if (!l) throw new Error('Line gone');
            if (!this.inBand(l.comm, l.min, x.price)) throw new Error(`${COMMS[l.comm].name}: ask must sit in the band`);
            const have = sum(stock.filter((b) => b.comm === l.comm && gi(b.decl) >= gi(l.min)), (b) => b.qty);
            const key = l.comm; promised[key] = (promised[key] || 0) + x.qty;
            if (promised[key] > have) throw new Error(`Asks must be backed by stock: you hold ${have} ${COMMS[l.comm].name} at grade ${l.min}+`);
          }
          this.asks[seat] = asks; P.touched.asks = true;
          return { ok: true };
        }
        case 'relabel': {
          need('bazaar', 'D');
          const b = P.stock.find((x) => x.id === a.batchId); if (!b) throw new Error('No such stock');
          if (b.decl === 'A') throw new Error('Already Grade A');
          if (b.caught) throw new Error('Relabelled by jaanch: cannot change');
          b.decl = GRADES[gi(b.decl) + 1]; b.upBy = seat;
          return { ok: true };
        }
        case 'godownPost': {
          need('bazaar', 'M');
          const c = a.comm; if (!COMMS[c]) throw new Error('Unknown commodity');
          const qty = Math.floor(+a.qty || 0), price = r0(+a.price);
          if (qty <= 0) { delete this.godownPost[c]; return { ok: true }; }
          if (!this.inBand(c, 'B', price)) throw new Error('Godown price must sit in the band');
          if (P.cash < 0) throw new Error('Fund is negative');
          this.godownPost[c] = { price, qty };
          this.log(`Godown posts ${COMMS[c].name} at ₹${price} (Grade B) for up to ${qty} units.`, 'godown');
          return { ok: true };
        }
        case 'godownOffer': {
          need('bazaar', 'K');
          const c = a.comm; const post = this.godownPost[c]; if (!post) throw new Error('No godown price for that');
          const have = sum(this.kisanUnsold(seat).filter((b) => b.comm === c), (b) => b.qty);
          const q = clamp(Math.floor(+a.qty || 0), 0, have);
          (this.godownOffers[seat] ||= {})[c] = q;
          return { ok: true };
        }
        case 'upgrade': {
          need('kaamkaaj');
          if (this.day >= this.days) throw new Error('No upgrades on the last day');
          if (P.upgradedToday) throw new Error('One upgrade per day');
          if (P.cash < 0) throw new Error('Cash is negative: upgrades are blocked');
          const sp = this.nextSpace(P, a.branch);
          if (!sp) throw new Error('Road complete');
          if (sp.needBranch) throw new Error('Choose a branch');
          if (P.cash < sp.cost) throw new Error('Not enough cash');
          P.cash -= sp.cost; P.road.owned.push(sp.id); P.road.pos++; if (sp.branch) P.road.branch = sp.branch;
          P.upgradedToday = true; P.stats.upgrades = (P.stats.upgrades || 0) + sp.cost;
          this.applyUpgrade(P, sp.id);
          this.log(`${this.nameOf(seat)} builds ${sp.name} on ${ROLE_INFO[P.role].road}.`, 'road', { seat });
          return { ok: true };
        }
        default: throw new Error('Unknown action');
      }
    } catch (e) { return { err: e.message }; }
  }

  nameOf(seat) { return this.names?.[seat] || 'Seat ' + (seat + 1); }

  nextSpace(P, branch) {
    const road = ROADS[P.role], pos = P.road.pos;
    if (pos === 0) return { ...road.entry };
    if (pos >= 1 && pos <= 3) {
      const b = P.road.branch || (road.branches[branch] ? branch : null);
      if (!b) return { needBranch: true };
      return { ...road.branches[b].spaces[pos - 1], branch: b };
    }
    if (pos === 4) return { ...road.final };
    return null;
  }
  applyUpgrade(P, id) {
    switch (id) {
      case 'seed': P.prodCut = 0.05; break;
      case 'plot': P.capacity += 25; break;
      case 'yard': P.yardCap = 60; break;
      case 'portfolio2': { const extra = COMM_IDS.filter((c) => !P.portfolio.includes(c)); this.shuffle(extra); P.portfolio.push(...extra.slice(0, 2)); break; }
      case 'cold1': P.cold += 30; break;
      case 'cold2': P.cold += 30; P.storage += 30; break;
      case 'shed1': case 'shed2': P.storage += 25; break;
      case 'ration': P.limit = 40; break;
      case 'weekly': P.limit += 10; break;
      case 'family': P.cash += 1500; this.report(this.gSeat, 'Your family sent ₹1,500 from the village.', 'good'); break;
      case 'vigil': P.jaanchPerDay += 1; break;
      case 'gext': this.godown.cap += 40; break;
    }
  }

  freeStorage(P) { return P.storage - sum(P.stock, (b) => b.qty); }
  kisanUnsold(seat) { return this.P[seat].unsold || []; }

  // ---------- Jaanch ----------
  inspectLot(l, announce) {
    const caught = gi(l.decl) > gi(l.trueG);
    l.jaanch = caught ? 'caught' : 'ok';
    const rec = { day: this.day, seat: l.seller, comm: l.comm, where: 'lot', caught, units: l.qty, declared: l.decl, trueG: l.trueG };
    if (caught) {
      const fine = r0(0.2 * l.qty * this.ref(l.comm, l.decl));
      this.P[l.seller].cash -= fine; this.P[l.seller].stats.penalties = (this.P[l.seller].stats.penalties || 0) + fine;
      rec.fine = fine; l.caught = true; l.decl = l.trueG;
      this.report(l.seller, `Jaanch caught your ${COMMS[l.comm].name} lot (declared ${rec.declared}, true ${l.trueG}). Fine ₹${fine}.`, 'bad');
    }
    this.jaanchLog.push(rec); this.jaanchToday.push(rec);
    if (announce) this.log(`Jaanch on ${this.nameOf(l.seller === 'npc' ? -1 : l.seller)}'s ${COMMS[l.comm].name} lot: ${caught ? 'CAUGHT, relabelled to ' + l.trueG : 'honest'}.`, caught ? 'caught' : 'honest', { comm: l.comm });
    if (this.P[this.mSeat].road.owned.includes('lab') && announce) {
      for (const o of this.lots) if (o !== l && o.comm === l.comm && !o.jaanch) this.inspectLot(o, false);
    }
    this.bird.feathers = this.feathers();
  }
  inspectStock(seat, comm) {
    const holder = seat === this.mSeat ? this.godown.stock : this.P[seat].stock;
    const items = holder.filter((b) => b.comm === comm);
    let caught = false, fineTotal = 0, units = 0;
    for (const b of items) {
      units += b.qty;
      if (gi(b.decl) > gi(b.trueG)) {
        caught = true;
        const kisanFirst = b.kDecl && gi(b.kDecl) > gi(b.trueG) && b.src != null && b.src !== 'npc';
        const payer = kisanFirst ? b.src : (b.upBy ?? seat);
        const fine = r0(0.2 * b.qty * this.ref(comm, b.decl));
        this.P[payer].cash -= fine; this.P[payer].stats.penalties = (this.P[payer].stats.penalties || 0) + fine; fineTotal += fine;
        if (kisanFirst && b.paid) {
          const refund = r0(b.paid * b.qty * (1 - MULT[b.trueG] / MULT[b.kDecl]));
          this.P[payer].cash -= refund; this.P[payer].stats.penalties += refund;
          const holderP = this.P[seat]; holderP.cash += refund;
          this.report(seat, `Refund ₹${refund} from ${this.nameOf(payer)} for misgraded ${COMMS[comm].name}.`, 'good');
        }
        if (b.saleId) { const s = this.sales.find((x) => x.id === b.saleId); if (s) s.caught = true; }
        this.report(payer, `Jaanch caught misgraded ${COMMS[comm].name} (${b.decl} declared, true ${b.trueG}). Fine ₹${fine}.`, 'bad');
        b.decl = b.trueG; b.kDecl = b.trueG; b.caught = true; b.upBy = null;
      }
    }
    const rec = { day: this.day, seat, comm, where: 'stock', caught, units, fine: fineTotal };
    this.jaanchLog.push(rec); this.jaanchToday.push(rec);
    this.log(`Jaanch at ${seat === this.mSeat ? 'the godown' : this.nameOf(seat) + "'s dukaan"} on ${COMMS[comm].name}: ${units === 0 ? 'no stock found' : caught ? 'CAUGHT, relabelled' : 'honest'}.`, caught ? 'caught' : 'honest', { comm });
    this.bird.feathers = this.feathers();
  }
  feathers() {
    const insp = this.jaanchLog.filter((j) => j.units > 0);
    if (!insp.length) return 12;
    return r0(12 * insp.filter((j) => !j.caught).length / insp.length);
  }

  // ---------- Phase transitions ----------
  allReady(humanSeats) { return this.P.every((P) => P.ready); }

  endPhase() {
    const ph = this.phase;
    if (ph === 'reveal') return this.beginDay();
    if (ph === 'khabar') this.phase = 'taiyaari';
    else if (ph === 'taiyaari') { this.closeTaiyaari(); this.phase = 'boli'; }
    else if (ph === 'boli') { this.resolveBoli(); this.phase = 'bazaar'; }
    else if (ph === 'bazaar') { this.closeBazaar(); this.phase = this.day >= this.days ? 'hisaab' : 'kaamkaaj'; if (this.phase === 'hisaab') this.hisaab(); }
    else if (ph === 'kaamkaaj') { this.phase = 'hisaab'; this.hisaab(); }
    else if (ph === 'hisaab') {
      if (this.day >= this.days) { this.finalAudit(); this.phase = 'audit'; }
      else return this.beginDay();
    } else if (ph === 'audit') { this.phase = 'report'; }
    for (const P of this.P) P.ready = false;
  }

  closeTaiyaari() {
    // Kisans who did not commit tomorrow's production: autopilot repeats yesterday's plan if cash allows.
    for (const k of this.kIdx) {
      const P = this.P[k];
      if (this.day < this.days && P.planFor === this.day + 1 && !P.plan.length && !P.touched.plan) {
        const rep = (P.lastPlan || []).map((l) => ({ ...l }));
        if (rep.length && this.planCost(P, rep, this.day + 1) <= P.cash && P.cash >= 0) { this.payPlan(P, rep, this.day + 1); this.report(k, 'Autopilot repeated yesterday’s production for tomorrow.', 'n'); }
      }
    }
    const lines = this.wanted.map((l) => `${l.qty} ${COMMS[l.comm].name} (min ${l.min})`);
    this.log(lines.length ? `Grahak’s wanted list is up: ${lines.join(', ')}.` : 'No wanted list today.', 'wanted');
    if (this.nextFee !== this.fee) this.log(`The Maalik sets tomorrow’s fee to ${{ L: 'Low 4%', S: 'Standard 6%', H: 'High 8%' }[this.nextFee]}.`, 'fee');
  }

  pay(fromSeat, toSeat, amount) { if (fromSeat != null && fromSeat !== 'npc') this.P[fromSeat].cash -= amount; if (toSeat != null && toSeat !== 'npc') this.P[toSeat].cash += amount; }
  feeOn(amount, sellerSeat, isGodown) {
    if (isGodown) return 0;
    const f = r0(amount * FEES[this.fee]);
    this.P[this.mSeat].cash += f; this.P[this.mSeat].stats.fees += f;
    if (sellerSeat !== 'npc' && sellerSeat != null) { this.P[sellerSeat].cash -= f; this.P[sellerSeat].stats.feesPaid = (this.P[sellerSeat].stats.feesPaid || 0) + f; }
    return f;
  }
  recordSale(o) { const s = { id: this.id(), day: this.day, caught: false, ...o }; this.sales.push(s); return s; }

  resolveBoli() {
    const rot = this.day % Math.max(1, this.n);
    const order = (s) => (s - rot + this.n) % this.n;
    const summary = [];
    for (const l of this.lots) {
      const bs = [];
      for (const [seat, list] of Object.entries(this.bids)) for (const b of list) if (b.lotId === l.id) bs.push({ seat: +seat, ...b });
      bs.sort((a, b) => b.price - a.price || this.P[a.seat].stats.wonToday - this.P[b.seat].stats.wonToday || order(a.seat) - order(b.seat));
      let left = l.qty, sold = 0, value = 0;
      for (const b of bs) {
        if (left <= 0) break;
        if (b.price < l.reserve) { if (l.seller !== 'npc') this.report(b.seat, `Your ₹${b.price} bid on ${COMMS[l.comm].name} was below the hidden reserve.`, 'n'); continue; }
        const D = this.P[b.seat];
        const q = Math.min(b.qty, left, this.freeStorage(D));
        if (q <= 0) continue;
        const cost = q * b.price;
        const trans = r0(q * this.transportD(D) * this.evTransport());
        D.cash -= cost + trans; D.stats.acquired += q; D.stats.wonToday += q; D.stats.purchases = (D.stats.purchases || 0) + cost; D.stats.transport = (D.stats.transport || 0) + trans;
        if (l.seller !== 'npc') { this.P[l.seller].cash += cost; this.P[l.seller].stats.sold += q; this.P[l.seller].stats.soldValue += cost; }
        this.feeOn(cost, l.seller);
        const sale = this.recordSale({ seller: l.seller, buyer: b.seat, comm: l.comm, qty: q, value: cost, decl: l.decl, trueG: l.trueG, channel: 'boli', caughtBefore: !!l.caught, lotCaught: !!l.caught });
        D.stock.push({ id: this.id(), comm: l.comm, qty: q, trueG: l.trueG, decl: l.decl, kDecl: l.decl, arr: l.arr, shelf: l.shelf, paid: b.price, src: l.seller, saleId: sale.id, aged: !!l.aged, caught: !!l.caught });
        this.report(b.seat, `Won ${q} ${COMMS[l.comm].name} (${l.decl}) at ₹${b.price} from ${l.seller === 'npc' ? 'the NPC farmers' : this.nameOf(l.seller)}.`, 'good');
        if (l.seller !== 'npc') this.report(l.seller, `${this.nameOf(b.seat)} bought ${q} ${COMMS[l.comm].name} at ₹${b.price}.`, 'good');
        left -= q; sold += q; value += cost;
      }
      l.sold = sold; l.left = left;
      if (sold) summary.push(`${sold} ${COMMS[l.comm].name}${l.seller === 'npc' ? ' (NPC)' : ''} at avg ₹${r0(value / sold)}`);
      else if (l.seller !== 'npc') this.report(l.seller, `Your ${COMMS[l.comm].name} lot did not sell at the Boli.`, 'bad');
    }
    this.log(summary.length ? `Boli closes: ${summary.join(' · ')}.` : 'Boli closes with no sales.', 'boli');
    // Unsold Kisan units sit in the yard area until Hisaab, offered to the godown in Bazaar.
    for (const k of this.kIdx) this.P[k].unsold = [];
    for (const l of this.lots) {
      if (l.seller === 'npc' || !l.left) continue;
      this.P[l.seller].unsold.push({ id: this.id(), comm: l.comm, qty: l.left, trueG: l.trueG, decl: l.decl, arr: l.arr, shelf: l.shelf, lotCaught: !!l.caught, aged: !!l.aged });
    }
  }

  takeUnits(stock, pred, qty) {
    const cands = stock.filter(pred).sort((a, b) => a.arr - b.arr);
    const out = [];
    for (const b of cands) {
      if (qty <= 0) break;
      const n = Math.min(b.qty, qty);
      out.push({ ...b, qty: n });
      b.qty -= n; qty -= n;
    }
    for (let i = stock.length - 1; i >= 0; i--) if (stock[i].qty <= 0) stock.splice(i, 1);
    return out;
  }

  closeBazaar() {
    const G = this.P[this.gSeat];
    const M = this.P[this.mSeat];
    const rot = this.day % Math.max(1, this.n);
    const filledToday = {};
    // 1. Wanted list fills (lowest ask first, each at own ask).
    const gStockReady = (b) => b.arr2 == null || b.arr2 < this.day;
    for (const l of this.wanted) {
      const asks = [];
      for (const [seat, list] of Object.entries(this.asks)) for (const x of list) if (x.lineId === l.id) asks.push({ seat: +seat, ...x });
      asks.sort((a, b) => a.price - b.price
        || (this.P[b.seat].road.owned.includes('loyalty') ? 1 : 0) - (this.P[a.seat].road.owned.includes('loyalty') ? 1 : 0)
        || (filledToday[a.seat] || 0) - (filledToday[b.seat] || 0)
        || ((a.seat - rot + this.n) % this.n) - ((b.seat - rot + this.n) % this.n));
      const tester = G.road.owned.includes('tester');
      const caughtSeats = tester ? new Set(this.jaanchLog.filter((j) => j.caught).map((j) => j.seat)) : null;
      const haggle = G.road.owned.includes('round2') ? 0.95 : 1;
      for (const x of asks) {
        let need = l.qty - l.filled; if (need <= 0) break;
        if (x.price > l.max) continue;
        if (tester && caughtSeats.has(x.seat)) continue;
        const isG = x.seat === this.mSeat;
        const stock = isG ? this.godown.stock : this.P[x.seat].stock;
        const pay = Math.round(x.price * haggle);
        const affordable = Math.floor(Math.max(0, G.cash) / pay);
        const q = Math.min(need, x.qty, affordable);
        if (q <= 0) continue;
        const got = this.takeUnits(stock, (b) => b.comm === l.comm && gi(b.decl) >= gi(l.min) && (!isG || gStockReady(b)), q);
        const n = sum(got, (b) => b.qty);
        if (!n) continue;
        const amount = n * pay;
        G.cash -= amount; G.stats.spent += amount;
        this.P[x.seat].cash += amount;
        if (isG) { M.stats.gSell += amount; } else { this.P[x.seat].stats.revenue = (this.P[x.seat].stats.revenue || 0) + amount; }
        this.feeOn(amount, x.seat, isG);
        for (const b of got) {
          const s = this.recordSale({ seller: x.seat, buyer: this.gSeat, comm: l.comm, qty: b.qty, value: b.qty * pay, decl: b.decl, trueG: b.trueG, channel: 'wanted', upBy: b.upBy ?? null, godown: isG });
          G.pantry.push({ comm: l.comm, qty: b.qty, day: this.day, decl: b.decl, trueG: b.trueG, price: pay, refTrue: this.ref(l.comm, b.trueG), refDecl: this.ref(l.comm, b.decl), saleId: s.id });
          if (!isG) this.markFinal(this.P[x.seat], b);
        }
        l.filled += n; filledToday[x.seat] = (filledToday[x.seat] || 0) + n;
        this.lastFilledAsk[l.comm] = Math.min(this.lastFilledAsk[l.comm] ?? Infinity, x.price);
        this.report(x.seat, `Grahak line filled: ${n} ${COMMS[l.comm].name} at ₹${x.price}.`, 'good');
        this.report(this.gSeat, `Bought ${n} ${COMMS[l.comm].name} at ₹${x.price} from ${isG ? 'the godown' : this.nameOf(x.seat)}.`, 'good');
        this.finalUnits = (this.finalUnits || 0) + n;
      }
      if (l.filled < l.qty) this.report(this.gSeat, `${l.qty - l.filled} ${COMMS[l.comm].name} unmet (no ask at or under your ₹${l.max}).`, 'bad');
    }

    // 2. Walk-in buyers split by sellable stock (declared grade only).
    const sellers = [...this.dIdx];
    if (M.road.owned.includes('gcounter')) sellers.push(this.mSeat);
    const sellable = (b) => !(b.aged && b.decl === 'C') && !(b.decl === 'C' && COMMS[b.comm].sens === 'H') && (b.arr2 == null || b.arr2 < this.day);
    const walkSold = {};
    for (const c of COMM_IDS) {
      let R = this.walkDemand[c] || 0;
      const active = new Set(sellers);
      let guard = 0;
      while (R > 0 && active.size && guard++ < 10) {
        const w = {};
        for (const s of active) {
          const st = (s === this.mSeat ? this.godown.stock : this.P[s].stock).filter((b) => b.comm === c && sellable(b));
          const units = sum(st, (b) => b.qty);
          if (!units) { active.delete(s); continue; }
          const P = this.P[s];
          let wt = sum(st, (b) => b.qty * (b.decl === 'A' && P.road.owned.includes('freshg') ? 2 : 1));
          if (P.road.owned.includes('stall2')) wt *= 1.5;
          w[s] = { wt, units };
        }
        const W = sum(Object.values(w), (x) => x.wt); if (!W) break;
        const alloc = {}; let given = 0;
        const rems = [];
        for (const [s, x] of Object.entries(w)) { const share = R * x.wt / W; const a = Math.min(x.units, Math.floor(share)); alloc[s] = a; given += a; rems.push([s, share - Math.floor(share)]); }
        rems.sort((a, b) => b[1] - a[1]);
        for (const [s] of rems) { if (given >= R) break; if (alloc[s] < w[s].units) { alloc[s]++; given++; } }
        if (!given) break;
        for (const [s0, a] of Object.entries(alloc)) {
          const s = +s0; if (!a) continue;
          const isG = s === this.mSeat;
          const stock = isG ? this.godown.stock : this.P[s].stock;
          const got = this.takeUnits(stock, (b) => b.comm === c && sellable(b), a);
          for (const b of got) {
            const price = this.retail(c, b.decl);
            const amount = r0(b.qty * price);
            this.P[s].cash += amount;
            if (isG) M.stats.gSell += amount; else this.P[s].stats.revenue = (this.P[s].stats.revenue || 0) + amount;
            this.feeOn(amount, s, isG);
            this.recordSale({ seller: s, buyer: 'walkin', comm: c, qty: b.qty, value: amount, decl: b.decl, trueG: b.trueG, channel: 'walkin', upBy: b.upBy ?? null, godown: isG });
            if (!isG) this.markFinal(this.P[s], b);
            walkSold[s] = (walkSold[s] || 0) + b.qty;
            this.finalUnits = (this.finalUnits || 0) + b.qty;
          }
        }
        R -= given;
      }
    }
    for (const [s, q] of Object.entries(walkSold)) this.report(+s, `Walk-in shoppers bought ${q} units from your ${+s === this.mSeat ? 'godown counter' : 'dukaan'}.`, 'good');
    const walkTot = sum(Object.values(walkSold));
    const demTot = sum(Object.values(this.walkDemand));
    this.log(`Rangeen Bazaar closes: walk-ins bought ${walkTot} of ${demTot} wanted.`, 'bazaar');

    // 3. Godown purchases delivered (proportional fill).
    for (const [c, post] of Object.entries(this.godownPost)) {
      const room = this.godown.cap - sum(this.godown.stock, (b) => b.qty);
      const cashRoom = Math.floor(Math.max(0, M.cash) / post.price);
      const cap = Math.max(0, Math.min(post.qty, room, cashRoom));
      const offers = Object.entries(this.godownOffers).map(([s, o]) => ({ s: +s, q: o[c] || 0 })).filter((o) => o.q > 0);
      const tot = sum(offers, (o) => o.q);
      if (!tot || !cap) continue;
      const fills = offers.map((o) => ({ ...o, f: tot <= cap ? o.q : Math.floor(o.q * cap / tot) }));
      let left = Math.min(cap, tot) - sum(fills, (f) => f.f);
      for (const f of fills) if (left > 0 && f.f < f.q) { f.f++; left--; }
      for (const f of fills) {
        if (!f.f) continue;
        const K = this.P[f.s];
        const got = this.takeUnits(K.unsold, (b) => b.comm === c, f.f);
        for (const b of got) {
          const unitPrice = r0(post.price * MULT[b.decl]);
          const amount = b.qty * unitPrice;
          M.cash -= amount; M.stats.gBuy += amount; K.cash += amount; K.stats.sold += b.qty; K.stats.soldValue += amount;
          const s = this.recordSale({ seller: f.s, buyer: this.mSeat, comm: c, qty: b.qty, value: amount, decl: b.decl, trueG: b.trueG, channel: 'godown', lotCaught: b.lotCaught });
          this.godown.stock.push({ id: this.id(), comm: c, qty: b.qty, trueG: b.trueG, decl: b.decl, kDecl: b.decl, arr: b.arr, shelf: b.shelf + (M.road.owned.includes('gcold') ? 1 : 0), paid: unitPrice, src: f.s, saleId: s.id, arr2: this.day, aged: b.aged });
          this.report(f.s, `Godown bought ${b.qty} ${COMMS[c].name} at ₹${unitPrice}.`, 'good');
        }
      }
    }
  }

  markFinal(D, b) {
    D.stats.finalSold = (D.stats.finalSold || 0) + b.qty;
    D.stats.soldFresh = (D.stats.soldFresh || 0) + b.qty;
  }

  hisaab() {
    const d = this.day;
    const M = this.P[this.mSeat];
    // Cold rooms: pause ageing for one day, once per unit, on the units closest to spoiling.
    for (const s of this.dIdx) {
      const D = this.P[s]; let cap = D.cold; if (!cap) continue;
      const cand = D.stock.filter((b) => !b.chilled).sort((a, b) => (a.arr + a.shelf) - (b.arr + b.shelf));
      for (const b of cand) {
        if (cap <= 0) break;
        if (b.qty > cap) { const rest = { ...b, id: this.id(), qty: b.qty - cap }; b.qty = cap; D.stock.push(rest); }
        b.arr += 1; b.chilled = true; cap -= b.qty;
      }
    }
    // Storage, yard, upkeep
    for (const s of this.dIdx) { const D = this.P[s]; const u = sum(D.stock, (b) => b.qty); const c = 2 * u; D.cash -= c; D.stats.storage = (D.stats.storage || 0) + c; }
    const gu = sum(this.godown.stock, (b) => b.qty); M.cash -= 2 * gu; M.stats.gStore = (M.stats.gStore || 0) + 2 * gu;
    M.cash -= UPKEEP; M.stats.upkeep += UPKEEP;
    if (M.road.owned.includes('pcold')) { M.cash += 250; M.stats.fees += 250; this.report(this.mSeat, 'Cold-room rent: ₹250.', 'good'); }
    if (M.dayStart) {
      const f = M.stats.fees - M.dayStart.fees, gb = M.stats.gBuy - M.dayStart.gBuy, gs = M.stats.gSell - M.dayStart.gSell;
      this.report(this.mSeat, `Fees collected today: ₹${f.toLocaleString('en-IN')} at ${{ L: 'Low 4%', S: 'Standard 6%', H: 'High 8%' }[this.fee]}.`, f > 0 ? 'good' : 'n');
      if (gb || gs) this.report(this.mSeat, `Godown bought ₹${gb.toLocaleString('en-IN')} and sold ₹${gs.toLocaleString('en-IN')} today.`, gs >= gb ? 'good' : 'n');
      this.report(this.mSeat, `Upkeep ₹${UPKEEP}${gu ? ` and godown storage ₹${2 * gu}` : ''}.`, 'bad');
      const caughtToday = this.jaanchToday.filter((j) => j.caught).length;
      if (this.jaanchToday.length) this.report(this.mSeat, `${this.jaanchToday.length} jaanch today, ${caughtToday} caught.`, caughtToday ? 'good' : 'n');
    }
    for (const s of this.dIdx) { const D = this.P[s]; const u = sum(D.stock, (b) => b.qty); if (u) this.report(s, `Storage for ${u} units overnight: ₹${2 * u}.`, 'n'); }
    for (const k of this.kIdx) {
      const K = this.P[k];
      const unsold = (K.unsold || []).sort((a, b) => b.arr - a.arr);
      let room = d >= this.days ? 0 : K.yardCap; const kept = []; let lost = 0;
      for (const b of unsold) {
        const age = d - b.arr + 1;
        if (age >= b.shelf + 1) { lost += b.qty; continue; }
        const keep = Math.min(room, b.qty); if (keep) { kept.push({ ...b, qty: keep }); room -= keep; }
        lost += b.qty - keep;
      }
      const yc = 2 * sum(kept, (b) => b.qty); K.cash -= yc; K.stats.yard = (K.stats.yard || 0) + yc;
      for (const b of kept) if (d - b.arr + 1 === b.shelf) { b.trueG = down(b.trueG); b.aged = true; }
      K.yard = kept; K.unsold = [];
      if (lost) this.report(k, `${lost} unsold units were written off (no yard space or spoiled).`, 'bad');
      if (kept.length) this.report(k, `${sum(kept, (b) => b.qty)} units kept in the yard (₹${yc}).`, 'n');
    }
    // Ageing and expiry for dukaan and godown stock.
    const ageStock = (stock, owner) => {
      let exp = 0;
      for (let i = stock.length - 1; i >= 0; i--) {
        const b = stock[i]; const age = d - b.arr + 1;
        if (age >= b.shelf + 1) { exp += b.qty; stock.splice(i, 1); continue; }
        if (age === b.shelf && !b.aged) { b.trueG = down(b.trueG); b.decl = down(b.decl); if (b.kDecl) b.kDecl = down(b.kDecl); b.aged = true; }
      }
      return exp;
    };
    for (const s of this.dIdx) { const e = ageStock(this.P[s].stock); this.P[s].stats.expired += e; if (e) this.report(s, `${e} units expired at your dukaan and were written off.`, 'bad'); }
    const ge = ageStock(this.godown.stock); if (ge) this.report(this.mSeat, `${ge} godown units expired.`, 'bad');
    if (d >= this.days) { for (const s of this.dIdx) this.P[s].stock = []; this.godown.stock = []; }

    // Scores and the bird
    const board = this.leaderboard(false);
    this.history.push({ day: d, board: board.map((r) => ({ seat: r.seat, score: r.score, rank: r.rank })) });
    this.bird.perch = board[0]?.seat ?? null;
    this.log(`Hisaab: ${this.nameOf(board[0].seat)} leads with ${board[0].score.toFixed(1)}. The Saunchiraiya flies to their stall.`, 'hisaab');
  }

  // ---------- Scoring ----------
  evalBasket(G, uptoDay, trueGrades, wantLines = false) {
    const fridge = G.road.owned.includes('fridge') ? 1 : 0;
    const pool = G.pantry.map((p) => ({ ...p }));
    const lines = [];
    let essTot = 0, essMet = 0;
    const ess = this.basket.ess.filter((l) => l.due <= uptoDay).sort((a, b) => a.due - b.due);
    // Pass 1: on-time units for every line; pass 2: late units (count half).
    const st = ess.map((l) => ({ l, need: l.qty, ontime: 0, late: 0 }));
    for (const x of st) {
      for (const p of pool) {
        if (x.need <= 0) break;
        if (p.comm !== x.l.comm || p.qty <= 0 || gi(p.decl) < gi(x.l.min)) continue;
        if (p.day <= x.l.due && x.l.due - p.day + 1 <= COMMS[x.l.comm].shelf + fridge) { const n = Math.min(x.need, p.qty); p.qty -= n; x.need -= n; x.ontime += n; }
      }
    }
    for (const x of st) {
      for (const p of pool) {
        if (x.need <= 0) break;
        if (p.comm !== x.l.comm || p.qty <= 0 || gi(p.decl) < gi(x.l.min)) continue;
        if (p.day > x.l.due) { const n = Math.min(x.need, p.qty); p.qty -= n; x.need -= n; x.late += n; }
      }
    }
    for (const x of st) {
      essTot += x.l.qty; essMet += x.ontime + 0.5 * x.late;
      lines.push({ ...x.l, ontime: x.ontime, late: x.late, need: x.l.due >= this.day ? x.need : 0, needRaw: x.need });
    }
    const opts = this.basket.opt;
    let wTot = 0, wMet = 0;
    for (const o of opts) {
      wTot += o.weight;
      let have = 0;
      for (const p of pool) if (p.comm === o.comm && p.qty > 0) {
        const mult = p.day === this.peakDay && G.road.owned.includes('festival') ? 2 : 1;
        const n = Math.min(p.qty, Math.ceil((o.qty - have) / mult)); p.qty -= n; have += n * mult; if (have >= o.qty) break;
      }
      wMet += o.weight * Math.min(1, have / o.qty);
    }
    // While the season runs, optionals are judged against the share of the season played so far.
    const optShare = wTot ? wMet / wTot : 0;
    const optPace = uptoDay >= this.days ? 1 : Math.max(uptoDay / this.days, 0.01);
    const basket = (essTot ? 0.75 * essMet / essTot : 0.75) + 0.25 * Math.min(1, optShare / optPace);
    return { basket, essTot, essMet, lines };
  }

  kpis(P, final) {
    const d = Math.max(1, this.day);
    const prorate = final ? 1 : d / this.days;
    const kpiScore = (ratio, bench) => clamp((ratio / bench) * 100, 0, 120);
    let k = [];
    if (P.role === 'K') {
      const roc = (P.cash - P.start + (final ? 0 : this.pendingValueK(P))) / P.start;
      const sell = P.stats.produced ? P.stats.sold / P.stats.produced : 0;
      const mine = this.sales.filter((s) => s.seller === P.seat);
      const tot = sum(mine, (s) => s.value);
      const ok = sum(mine.filter((s) => !(s.caught || s.lotCaught) && (!final || gi(s.trueG) >= gi(s.decl))), (s) => s.value);
      const qual = tot ? ok / tot : 1;
      const b = BENCH.K;
      k = [
        { id: 'roc', name: 'Return on capital', ratio: roc, bench: b.roc[this.n] * prorate, w: b.w[0], fmt: 'pct' },
        { id: 'sell', name: 'Sell-through', ratio: sell, bench: b.sell, w: b.w[1], fmt: 'pct' },
        { id: 'qual', name: 'Quality fulfilment', ratio: qual, bench: b.quality, w: b.w[2], fmt: 'pct' },
      ];
    } else if (P.role === 'D') {
      const roc = (P.cash - P.start) / P.start;
      const inv = P.stats.acquired ? P.stats.soldFresh / P.stats.acquired : 0;
      const fair = (this.demandTotals.walk + this.demandTotals.ess) / Math.max(1, this.dIdx.length);
      const mine = this.sales.filter((s) => s.seller === P.seat && (s.buyer === 'walkin' || s.buyer === this.gSeat));
      const honest = sum(mine.filter((s) => !(final && s.upBy === P.seat && !s.caught && gi(s.decl) > gi(s.trueG))), (s) => s.qty);
      const cust = fair ? honest / fair : 0;
      const b = BENCH.D;
      // Stock still on the shelf is valued at cost while the game runs, so buying isn't punished mid-season.
      const held = final ? 0 : sum(P.stock, (x) => x.qty * (x.paid || 0));
      k = [
        { id: 'roc', name: 'Return on capital', ratio: (P.cash - P.start + held) / P.start, bench: b.roc[this.n] * prorate, w: b.w[0], fmt: 'pct' },
        { id: 'inv', name: 'Inventory efficiency', ratio: final ? inv : (P.stats.acquired ? (P.stats.soldFresh + sum(P.stock, (x) => x.qty)) / P.stats.acquired : 0), bench: b.inv, w: b.w[1], fmt: 'pct' },
        { id: 'cust', name: 'Customer fulfilment', ratio: cust, bench: b.cust, w: b.w[2], fmt: 'pct' },
      ];
    } else if (P.role === 'G') {
      const bk = this.evalBasket(P, final ? this.days : d, final);
      const spent = P.stats.spent;
      const val = sum(P.pantry, (p) => p.qty * (final ? p.refTrue : p.refDecl));
      const vfm = spent ? val / spent : 0;
      const sav = (P.cash / P.start) * bk.basket;
      const b = BENCH.G;
      k = [
        { id: 'basket', name: 'Basket fulfilment', ratio: bk.basket, bench: b.basket, w: b.w[0], fmt: 'pct' },
        { id: 'vfm', name: 'Value for money', ratio: vfm, bench: b.vfm, w: b.w[1], fmt: 'x' },
        { id: 'sav', name: 'Savings', ratio: final ? sav : (bk.basket * Math.max(0, P.cash - (P.start * (1 - d / this.days) * 0.85)) / P.start), bench: b.savings, w: b.w[2], fmt: 'pct' },
      ];
    } else if (P.role === 'M') {
      const rof = (P.cash - P.start + (final ? 0 : sum(this.godown.stock, (x) => x.qty * (x.paid || 0)))) / P.start;
      const thru = this.supplied ? (this.finalUnits || 0) / this.supplied : 0;
      const tot = sum(this.sales, (s) => s.value);
      const honest = sum(this.sales.filter((s) => s.caught || s.lotCaught || !final || gi(s.trueG) >= gi(s.decl)), (s) => s.value);
      const trust = tot ? honest / tot : 1;
      const b = BENCH.M;
      k = [
        { id: 'rof', name: 'Return on fund', ratio: rof, bench: b.rof * prorate, w: b.w[0], fmt: 'pct' },
        { id: 'thru', name: 'Throughput', ratio: thru, bench: b.thru, w: b.w[1], fmt: 'pct' },
        { id: 'trust', name: 'Market trust', ratio: trust, bench: b.trust, w: b.w[2], fmt: 'pct' },
      ];
    }
    for (const x of k) x.score = kpiScore(x.ratio, x.bench);
    const score = sum(k, (x) => x.w * x.score) / 100;
    return { kpis: k, score };
  }
  pendingValueK(P) {
    // Production paid for tomorrow is an asset in flight while the season runs.
    return P.planFor === this.day + 1 ? (P.planPaid || 0) : 0;
  }

  leaderboard(final) {
    const rows = this.P.map((P) => ({ seat: P.seat, role: P.role, ...this.kpis(P, final) }));
    rows.sort((a, b) => b.score - a.score || b.kpis[0].score - a.kpis[0].score);
    rows.forEach((r, i) => { r.rank = i + 1; });
    return rows;
  }
  leader() { return this.leaderboard(false)[0]?.seat ?? null; }

  finalAudit() {
    const before = this.leaderboard(false);
    const after = this.leaderboard(true);
    const tot = sum(this.sales, (s) => s.value);
    const bluffs = this.sales.filter((s) => gi(s.decl) > gi(s.trueG) && !s.caught);
    const trustKpi = after.find((r) => r.role === 'M').kpis.find((k) => k.id === 'trust');
    const ending = trustKpi.score >= 100 ? 'sings' : trustKpi.score >= 90 ? 'soft' : 'flies';
    const awards = {};
    for (const role of ['K', 'D', 'G', 'M']) { const best = after.filter((r) => r.role === role)[0]; if (best) awards[role] = best.seat; }
    this.audit = {
      before: before.map((r) => ({ seat: r.seat, score: r.score, rank: r.rank })),
      after, ending, trustScore: trustKpi.score, awards, champion: after[0].seat,
      flips: bluffs.map((s) => ({ seller: s.seller, comm: s.comm, qty: s.qty, decl: s.decl, trueG: s.trueG, channel: s.channel })),
      tradedValue: tot,
      moments: this.moments(after),
    };
    this.over = true;
    this.log('Hisaab-kitaab: every chit is turned over by lantern light.', 'audit');
  }

  moments(after) {
    const out = {};
    for (const P of this.P) {
      const lines = [], hints = [];
      const hist = this.history.map((h) => h.board.find((r) => r.seat === P.seat)?.score ?? 0);
      let best = 0, worst = 0, bi = 0, wi = 0;
      for (let i = 1; i < hist.length; i++) { const dlt = hist[i] - hist[i - 1]; if (dlt > best) { best = dlt; bi = i; } if (dlt < worst) { worst = dlt; wi = i; } }
      if (hist.length > 1) {
        if (best > 0) lines.push({ k: 'Best call', t: `Day ${bi + 1}: your score climbed ${best.toFixed(1)} points.` });
        if (worst < 0) lines.push({ k: 'Costliest call', t: `Day ${wi + 1}: your score slipped ${(-worst).toFixed(1)} points.` });
      }
      if (P.role === 'K') {
        const st = P.stats.produced ? P.stats.sold / P.stats.produced : 0;
        lines.push({ k: 'The field', t: `You grew ${P.stats.produced} units and sold ${P.stats.sold} (${Math.round(st * 100)}%).` });
        if (st < 0.8) hints.push('A good share of what you grew never sold. What did the forecast say the market could absorb on those days?');
        const caught = this.jaanchLog.filter((j) => j.seat === P.seat && j.caught).length;
        if (caught) hints.push(`The jaanch caught you ${caught} time${caught > 1 ? 's' : ''}. Which commodities had the Maalik been watching?`);
        else hints.push('Was there a day when a lower reserve would have sold the whole lot instead of sending it to the yard?');
      }
      if (P.role === 'D') {
        lines.push({ k: 'The dukaan', t: `You bought ${P.stats.acquired} units; ${P.stats.expired} spoiled on your shelves.` });
        if (P.stats.expired > 10) hints.push('Several units spoiled on your shelves. Which commodities had the shortest shelf life on those days?');
        hints.push('How close did your winning bids sit to the Kisan’s likely reserve?');
      }
      if (P.role === 'G') {
        const bk = this.evalBasket(P, this.days, true);
        lines.push({ k: 'The basket', t: `You met ${Math.round(bk.essMet)} of ${bk.essTot} essential units and kept ₹${Math.round(P.cash).toLocaleString('en-IN')} of your purse.` });
        hints.push('Did any line go unmet because your hidden maximum sat just under the lowest ask?');
      }
      if (P.role === 'M') {
        lines.push({ k: 'The Kacheri', t: `You ran ${this.jaanchLog.length} jaanch and earned ₹${P.stats.fees.toLocaleString('en-IN')} in fees.` });
        hints.push('Which day had the most temptation to bluff, and where did your jaanch go that day?');
      }
      out[P.seat] = { lines, hints: hints.slice(0, 3), history: hist };
    }
    return out;
  }

  // ---------- Bots / autopilot ----------
  runBots(seats, style) { for (const s of seats) botAct(this, s, style?.[s] || 'balanced'); }

  // ---------- Views ----------
  publicLot(l, seat) {
    const own = l.seller === seat;
    return {
      id: l.id, seller: l.seller, comm: l.comm, qty: l.qty, decl: l.decl, seal: l.seal, jaanch: l.jaanch, npc: !!l.npc, yard: !!l.yard, aged: !!l.aged,
      sold: l.sold, left: l.left, reserve: own || l.npc ? l.reserve : undefined, trueG: own ? l.trueG : (l.jaanch ? l.trueG : undefined), arr: l.arr, shelf: l.shelf,
    };
  }

  view(seat) {
    const P = this.P[seat];
    const pub = {
      day: this.day, days: this.days, phase: this.phase, peakDay: this.peakDay, fee: this.fee, nextFee: this.phase === 'taiyaari' && P?.role !== 'M' ? undefined : this.nextFee,
      event: this.day ? this.ev() : null, ma: this.ma, walkDemand: this.walkDemand, fcToday: this.fcToday, fcTomorrow: this.fcTomorrow, arrivals: this.arrivals,
      bird: this.bird, season: SCENARIO, roles: this.P.map((x) => x.role),
      lots: this.lots.map((l) => this.publicLot(l, seat)),
      wanted: this.wanted.map((l) => ({ id: l.id, comm: l.comm, qty: l.qty, min: l.min, filled: l.filled, max: P?.role === 'G' ? l.max : undefined })),
      godownPost: this.godownPost,
      godownUnits: sum(this.godown.stock, (b) => b.qty),
      jaanch: this.jaanchLog.slice(-30),
      feed: this.feed.slice(-60),
      roads: this.P.map((x) => ({ seat: x.seat, role: x.role, pos: x.road.pos, branch: x.road.branch, owned: x.road.owned })),
      board: this.history.length ? this.leaderboard(false).map((r) => ({ seat: r.seat, role: r.role, score: r.score, rank: r.rank })) : null,
      history: this.history,
      ready: this.P.map((x) => x.ready),
      shopUnits: this.dIdx.map((s) => ({ seat: s, comms: Object.fromEntries(COMM_IDS.map((c) => [c, sum(this.P[s].stock.filter((b) => b.comm === c), (b) => b.qty)]).filter(([, v]) => v > 0)) })),
      audit: this.audit ? { ...this.audit, moments: undefined, myMoments: this.audit.moments[seat] } : null,
    };
    if (!P) return pub;
    const me = {
      seat, role: P.role, cash: P.cash, start: P.start, road: P.road, upgradedToday: P.upgradedToday,
      next: this.nextSpace(P), reports: (this.reports[seat] || []).slice(-40), kpis: this.kpis(P, !!this.audit),
    };
    if (P.role === 'K') Object.assign(me, {
      portfolio: P.portfolio, capacity: P.capacity, yardCap: P.yardCap, plan: P.plan, planFor: P.planFor, planPaid: P.planPaid, lastPlan: P.lastPlan,
      unsold: P.unsold || [], yard: P.yard, transport: this.transportK(P), costs: Object.fromEntries((P.portfolio || []).map((c) => [c, Object.fromEntries(GRADES.map((g) => [g, r0(this.prodCost(P, c, g))]))])),
      offers: this.godownOffers[seat] || {}, certified: P.road.owned.includes('certified'), stats: P.stats,
    });
    if (P.role === 'D') Object.assign(me, {
      stock: P.stock.map((b) => ({ id: b.id, comm: b.comm, qty: b.qty, decl: b.decl, kDecl: b.kDecl, arr: b.arr, shelf: b.shelf, paid: b.paid, src: b.src, aged: b.aged, upBy: b.upBy, caught: b.caught, chilled: b.chilled })),
      storage: P.storage, cold: P.cold, bids: this.bids[seat] || [], asks: this.asks[seat] || [], transport: this.transportD(P), stats: P.stats,
    });
    if (P.role === 'G') Object.assign(me, {
      basket: this.evalBasket(P, this.days, false, true), basketCard: this.basket, limit: P.limit, pantry: P.pantry.map((p) => ({ comm: p.comm, qty: p.qty, day: p.day, decl: p.decl, price: p.price })),
      wanted: this.wanted, lastFilledAsk: P.road.owned.includes('watcher') ? this.lastFilledAsk : null, stats: P.stats,
    });
    if (P.role === 'M') Object.assign(me, {
      jaanchLeft: P.jaanchLeft, jaanchPerDay: P.jaanchPerDay, godown: { cap: this.godown.cap, stock: this.godown.stock.map((b) => ({ comm: b.comm, qty: b.qty, decl: b.decl, arr: b.arr, shelf: b.shelf, paid: b.paid, ready: b.arr2 < this.day })) },
      asks: this.asks[seat] || [], nextFee: this.nextFee, stats: P.stats,
    });
    return { ...pub, me };
  }
}

// Bots and safe autopilot. Bots only read what their own seat could see.
import { COMMS, COMM_IDS, GRADES, BAND } from '../data.js';

const r0 = Math.round;
const sum = (a, f = (x) => x) => a.reduce((s, x) => s + f(x), 0);

// style: 'cautious' | 'balanced' | 'sharp' | 'autopilot'
export function botAct(m, seat, style = 'balanced') {
  const P = m.P[seat];
  const R = () => m.R();
  const ph = m.phase;
  const auto = style === 'autopilot';
  const aggr = style === 'sharp' ? 1 : style === 'cautious' ? -1 : 0;

  if (P.role === 'K') {
    if (ph === 'taiyaari') {
      for (const l of m.lots.filter((x) => x.seller === seat)) {
        let decl = l.trueG;
        // Sharp bots bluff now and then on commodities the Maalik has not inspected.
        const watched = m.jaanchLog.some((j) => j.comm === l.comm);
        if (!auto && style === 'sharp' && !P.road.owned.includes('certified') && l.trueG !== 'A' && !watched && R() < 0.25) decl = GRADES[GRADES.indexOf(l.trueG) + 1];
        const share = auto ? P.lastReserve : 0.66 + 0.06 * aggr + R() * 0.06;
        m.act(seat, { type: 'lot', lotId: l.id, decl, reserve: clampBand(m, l.comm, decl, m.ref(l.comm, decl) * share) });
      }
      if (m.day < m.days && !auto) {
        const fc = m.fcTomorrow || {};
        const plan = [];
        let room = P.capacity;
        const nK = m.kIdx.length;
        for (const c of P.portfolio) {
          const npcGuess = (10 * (m.dIdx.length - nK + 1)) / m.active.length;
          let q = Math.max(0, ((fc[c] || 0) - npcGuess) / nK) * (1.0 + 0.1 * aggr);
          if (COMMS[c].shelf <= 1) q *= 0.8;
          q = Math.min(room, Math.floor(q));
          if (q >= 3) {
            const grade = style === 'sharp' && COMMS[c].sens === 'H' && R() < 0.4 ? 'A' : style === 'cautious' && COMMS[c].sens === 'M' && R() < 0.3 ? 'C' : 'B';
            plan.push({ comm: c, qty: q, grade }); room -= q;
          }
        }
        while (plan.length && m.planCost(P, plan, m.day + 1) > P.cash * 0.8) { for (const l of plan) l.qty = Math.floor(l.qty * 0.85); }
        m.act(seat, { type: 'plan', plan: plan.filter((l) => l.qty > 0) });
      }
    }
    if (ph === 'bazaar' && !auto) {
      for (const [c] of Object.entries(m.godownPost)) {
        const have = sum((P.unsold || []).filter((b) => b.comm === c), (b) => b.qty);
        if (have) m.act(seat, { type: 'godownOffer', comm: c, qty: have });
      }
    }
    if (ph === 'kaamkaaj' && !auto) maybeUpgrade(m, seat, style);
  }

  if (P.role === 'D') {
    if (ph === 'boli' && !auto) {
      const bids = [];
      let cash = P.cash * 0.85, free = m.freeStorage(P);
      const held = (c) => sum(P.stock.filter((b) => b.comm === c), (b) => b.qty);
      const lots = [...m.lots].sort((a, b) => (m.walkDemand[b.comm] || 0) - (m.walkDemand[a.comm] || 0));
      const nD = m.dIdx.length;
      const want = {};
      for (const l of lots) {
        const c = l.comm;
        const need = ((m.walkDemand[c] || 0) / nD) * (1.2 + 0.1 * aggr) + sum(m.wanted.filter((w) => w.comm === c), (w) => w.qty) / nD - held(c) - (want[c] || 0);
        let q = Math.min(l.qty, Math.floor(need), free);
        if (q < 2) continue;
        if (l.decl === 'C' && COMMS[c].sens === 'H') continue;
        const ref = m.ref(c, l.decl);
        let share = l.npc ? 0.62 + R() * 0.04 : 0.8 + 0.04 * aggr + R() * 0.08;
        if (l.decl === 'A' && !l.seal && !l.jaanch && style !== 'sharp') share -= 0.04;
        const price = clampBand(m, c, l.decl, ref * share);
        if (q * price > cash) q = Math.floor(cash / price);
        if (q < 2) continue;
        bids.push({ lotId: l.id, qty: q, price });
        cash -= q * price; free -= q; want[c] = (want[c] || 0) + q;
      }
      m.act(seat, { type: 'bids', bids });
    }
    if (ph === 'bazaar' && !auto) {
      const asks = [];
      const used = {};
      for (const l of m.wanted) {
        const have = sum(P.stock.filter((b) => b.comm === l.comm && GRADES.indexOf(b.decl) >= GRADES.indexOf(l.min)), (b) => b.qty) - (used[l.comm] || 0);
        const q = Math.min(have, l.qty);
        if (q <= 0) continue;
        const price = clampBand(m, l.comm, l.min, m.ref(l.comm, l.min) * (1.0 + 0.04 * aggr + R() * 0.08));
        asks.push({ lineId: l.id, qty: q, price }); used[l.comm] = (used[l.comm] || 0) + q;
      }
      m.act(seat, { type: 'asks', asks });
      if (style === 'sharp' && R() < 0.2) {
        const b = P.stock.find((x) => x.decl === 'B' && !x.caught && !m.jaanchLog.some((j) => j.comm === x.comm));
        if (b) m.act(seat, { type: 'relabel', batchId: b.id });
      }
    }
    if (ph === 'kaamkaaj' && !auto) maybeUpgrade(m, seat, style);
  }

  if (P.role === 'G') {
    if (ph === 'taiyaari') {
      const lines = m.autoWanted(P, auto ? 1.05 : 1.12 + 0.04 * aggr);
      // Also pick up essentials due tomorrow for long-shelf goods, and an optional or two.
      if (!auto) {
        let qty = sum(lines, (l) => l.qty), purse = P.cash - sum(lines, (l) => l.qty * l.max);
        const next = m.unmetEssentials(P).filter((l) => l.due === m.day + 1 && COMMS[l.comm].shelf >= 3);
        for (const l of next) {
          const max = clampBand(m, l.comm, l.min, m.ref(l.comm, l.min) * 1.08);
          const q = Math.min(l.need, P.limit - qty, Math.floor(purse / max));
          if (q > 0) { lines.push({ comm: l.comm, qty: q, min: l.min, max }); qty += q; purse -= q * max; }
        }
      }
      m.act(seat, { type: 'wanted', lines });
    }
    if (ph === 'kaamkaaj' && !auto) maybeUpgrade(m, seat, style);
  }

  if (P.role === 'M') {
    if (ph === 'taiyaari' && !auto) {
      const lvl = m.day + 1 === m.peakDay ? 'L' : style === 'sharp' ? 'H' : 'S';
      m.act(seat, { type: 'fee', level: lvl });
      // Inspect the most tempting lots: Grade A, high price, not sealed.
      const cand = m.lots.filter((l) => !l.npc && !l.seal && !l.jaanch).sort((a, b) => score(m, b) - score(m, a));
      for (const l of cand.slice(0, Math.min(P.jaanchLeft, 1))) m.act(seat, { type: 'jaanch', lotId: l.id });
    }
    if (ph === 'bazaar' && !auto) {
      // Buy long-shelf gluts near the band floor.
      for (const c of COMM_IDS) {
        if (COMMS[c].shelf < 3) continue;
        const unsold = sum(m.kIdx.map((k) => sum((m.P[k].unsold || []).filter((b) => b.comm === c), (b) => b.qty)));
        if (unsold >= 5 && m.day < m.days) m.act(seat, { type: 'godownPost', comm: c, price: clampBand(m, c, 'B', m.ref(c, 'B') * 0.63), qty: Math.min(20, unsold) });
      }
      const asks = [];
      for (const l of m.wanted) {
        const have = sum(m.godown.stock.filter((b) => b.comm === l.comm && b.arr2 < m.day && GRADES.indexOf(b.decl) >= GRADES.indexOf(l.min)), (b) => b.qty);
        const q = Math.min(have, l.qty); if (q > 0) asks.push({ lineId: l.id, qty: q, price: clampBand(m, l.comm, l.min, m.ref(l.comm, l.min) * 0.98) });
      }
      if (asks.length) m.act(seat, { type: 'asks', asks });
      if (P.jaanchLeft > 0 && m.dIdx.length) {
        const s = m.dIdx[Math.floor(R() * m.dIdx.length)];
        const st = m.P[s].stock; if (st.length) { const b = st.reduce((a, x) => (x.decl === 'A' ? x : a), st[0]); m.act(seat, { type: 'jaanch', seat: s, comm: b.comm }); }
      }
    }
    if (ph === 'kaamkaaj' && !auto) maybeUpgrade(m, seat, style);
  }
  P.ready = true;
}

function score(m, l) { return (l.decl === 'A' ? 2 : 0) + COMMS[l.comm].base / 100 + (l.yard ? 1 : 0) + (m.day === m.days ? 1 : 0); }

function clampBand(m, c, g, p) {
  const [a, b] = m.band(c, g);
  return Math.max(a, Math.min(b, Math.round(p)));
}

function maybeUpgrade(m, seat, style) {
  const P = m.P[seat];
  if (m.day >= m.days - 1 && style !== 'sharp') return;
  if (m.day >= m.days) return;
  let sp = m.nextSpace(P);
  let branch;
  if (sp?.needBranch) { branch = m.R() < 0.5 ? 'L' : 'R'; sp = m.nextSpace(P, branch); }
  if (!sp) return;
  const reserveCash = P.role === 'G' ? P.start * 0.85 : P.start * 0.5;
  if (m.day > 3 && sp.cost > 2500) return;
  if (P.role === 'M' && P.road.pos >= 1 && style !== 'sharp') return;
  if (P.role === 'K' && m.R() < 0.7) return;
  if (P.cash - sp.cost > reserveCash && m.R() < 0.45) m.act(seat, { type: 'upgrade', branch });
}

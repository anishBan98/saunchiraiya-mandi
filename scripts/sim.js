// Headless bot matches: node scripts/sim.js [players] [matches] [days]
import { Match } from '../public/js/core/engine.js';
const n = +(process.argv[2] || 4), runs = +(process.argv[3] || 20), days = +(process.argv[4] || 6);
const styles = ['cautious', 'balanced', 'sharp'];
const agg = {}; let wins = {};
for (let r = 0; r < runs; r++) {
  const m = new Match({ seats: Array.from({ length: n }, () => ({})), days, seed: 1000 + r });
  const st = m.P.map((_, i) => styles[(i + r) % 3]);
  let guard = 0;
  while (m.phase !== 'report' && guard++ < 200) {
    if (['taiyaari', 'boli', 'bazaar', 'kaamkaaj'].includes(m.phase)) m.P.forEach((P, i) => m.runBots([i], st));
    m.endPhase();
  }
  const a = m.audit;
  for (const row of a.after) {
    const k = row.role; (agg[k] ||= { n: 0, score: 0, kp: [0, 0, 0] });
    agg[k].n++; agg[k].score += row.score; row.kpis.forEach((x, i) => agg[k].kp[i] += x.ratio);
  }
  wins[m.P[a.champion].role] = (wins[m.P[a.champion].role] || 0) + 1;
  if (r === 0) { console.log('ending', a.ending, 'trust', a.trustScore.toFixed(0), 'flips', a.flips.length); for (const row of a.after) console.log(row.role, row.score.toFixed(1), row.kpis.map((k) => `${k.id}=${k.ratio.toFixed(2)}`).join(' ')); }
}
for (const [k, v] of Object.entries(agg)) console.log(k, 'avg', (v.score / v.n).toFixed(1), v.kp.map((x) => (x / v.n).toFixed(2)).join(' '));
console.log('wins', wins);

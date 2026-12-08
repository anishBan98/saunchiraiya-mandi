import { Match } from '../public/js/core/engine.js';
import * as V from '../public/js/phases.js';
for (const n of [4,5,6]) {
const m = new Match({ seats: Array.from({length:n},()=>({})), days: 3, seed: 9+n }); m.names = m.P.map((_, i) => 'P' + i);
const room = { code: 'TEST', seats: m.P.map((_, i) => ({ i, nick: 'P' + i, avatar: 'kesar', bot: false })), state: 'game' };
let errs = 0;
while (m.phase !== 'report') {
  for (let s = 0; s < n; s++) {
    const game = m.view(s);
    const ctx = { game, me: game.me, room, you: { seat: s, pin: '1234' }, drafts: {}, fresh: () => false };
    const fn = { reveal: V.revealView, khabar: V.khabarView, taiyaari: V.taiyaariView, boli: V.boliView, bazaar: V.bazaarView, kaamkaaj: V.kaamkaajView, hisaab: V.hisaabView, audit: V.auditView }[m.phase];
    try { fn && fn(ctx); } catch (e) { errs++; if (errs < 6) console.log(n, m.phase, game.me.role, e.stack.split('\n').slice(0,3).join(' | ')); }
  }
  if (['taiyaari','boli','bazaar','kaamkaaj'].includes(m.phase)) m.P.forEach((P,i)=>m.runBots([i],Array(n).fill('sharp')));
  m.endPhase();
}
const game = m.view(0); try { V.reportView({ game, me: game.me, room, you: { seat: 0 }, drafts: {} }); } catch (e) { console.log('report', e.stack.split('\n').slice(0,3).join(' | ')); errs++; }
console.log(n, 'players render errors:', errs);
}

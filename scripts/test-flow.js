// Room-path tests against the real handler with an in-memory store and a fake clock.
import assert from 'node:assert/strict';
let T = 1_800_000_000_000; const realNow = Date.now; Date.now = () => T;
const { handle } = await import('../public/js/core/rooms.js');
const adv = (ms) => { T += ms; };
let pass = 0; const ok = (name) => { pass++; console.log('  ✓', name); };

// 1. Create room
const host = await handle({ op: 'create', nick: 'Anish', avatar: 'bulbul', size: 4, days: 1, pace: 'brisk', client: 'c1' });
assert.equal(host.t, 'state'); assert.match(host.room.code, /^[A-HJ-NP-Z2-9]{4}$/); assert.equal(host.room.size, 4);
const code = host.room.code, hTok = host.you.token; ok('create room with 4-char code ' + code);

// 2. Peek and join
const pk = await handle({ op: 'peek', code }); assert.equal(pk.exists, true); assert.equal(pk.filled, 1); ok('peek');
const p2 = await handle({ op: 'join', code, nick: 'Meera', avatar: 'meenal', client: 'c2' }); assert.equal(p2.t, 'state'); assert.equal(p2.room.seats.length, 2); ok('second player joins');
const dup = await handle({ op: 'join', code, nick: 'meera', client: 'c9' }).catch((e) => ({ t: 'error', msg: e.message })); assert.equal(dup.t, 'error'); ok('duplicate nickname refused: ' + dup.msg);
const bad = await handle({ op: 'join', code: 'ZZZZ', nick: 'X', client: 'c3' }).catch((e) => ({ t: 'error', msg: e.message })); assert.equal(bad.t, 'error'); ok('unknown code refused');

// 3. Only host can call bots / kick
const nb = await handle({ op: 'bots', code, token: p2.you.token, client: 'c2' }).catch((e) => ({ t: 'error', msg: e.message })); assert.equal(nb.t, 'error'); ok('non-host cannot call bots');
const p3 = await handle({ op: 'join', code, nick: 'Ravi', client: 'c3' });
const k = await handle({ op: 'kick', code, token: hTok, client: 'c1', seat: 2 }); assert.equal(k.room.seats.length, 2); ok('host removes a player in the lobby');
const p3b = await handle({ op: 'poll', code, token: p3.you.token, client: 'c3' }).catch((e) => ({ t: 'error', msg: e.message })); assert.equal(p3b.t, 'gone'); ok('removed player loses the seat');

// 4. Host starts; bots fill; roles dealt once
const early = await handle({ op: 'start', code, token: hTok, client: 'c1' }).catch((e) => ({ t: 'error', msg: e.message })); assert.equal(early.t, 'error'); ok('start refused while seats are empty: ' + early.msg);
const b = await handle({ op: 'bots', code, token: hTok, client: 'c1' }); assert.equal(b.room.seats.length, 4); assert.ok(!b.room.startAt); ok('full room waits for the host');
const ns = await handle({ op: 'start', code, token: p2.you.token, client: 'c2' }).catch((e) => ({ t: 'error', msg: e.message })); assert.equal(ns.t, 'error'); ok('non-host cannot start');
const go = await handle({ op: 'start', code, token: hTok, client: 'c1' }); assert.ok(go.room.startAt); ok('bots fill empty seats (' + b.room.seats.filter((s) => s.bot).map((s) => s.nick).join(', ') + ')');
adv(4100);
let s = await handle({ op: 'poll', code, token: hTok, client: 'c1', v: 0 }); assert.equal(s.room.state, 'game'); assert.equal(s.game.phase, 'reveal');
const roles = s.room.seats.map((x) => x.role).sort().join(''); assert.equal(roles, 'DGKM'); assert.match(s.you.pin, /^\d{4}$/); ok('match starts, roles dealt: ' + s.room.seats.map((x) => x.nick + '=' + x.role).join(' '));
const pin = s.you.pin;

// 5. Second device takes over the seat; old device is kicked
const other = await handle({ op: 'resume', code, token: hTok, client: 'c1b' }); assert.equal(other.t, 'state');
const old = await handle({ op: 'poll', code, token: hTok, client: 'c1', v: 0 }); assert.equal(old.t, 'kicked'); ok('one live device per seat');
await handle({ op: 'resume', code, token: hTok, client: 'c1' });

// 6. Remote rejoin needs PIN; 5 wrong PINs lock
const np = await handle({ op: 'join', code, nick: 'Meera', client: 'c2x' }); assert.equal(np.t, 'needPin'); ok('rejoin asks for PIN after the start');
const p2pin = (await handle({ op: 'poll', code, token: p2.you.token, client: 'c2' })).you.pin;
const wrong = p2pin === '1111' ? '2222' : '1111';
for (let i = 0; i < 4; i++) { const r = await handle({ op: 'join', code, nick: 'Meera', pin: wrong, client: 'c2x' }).catch((e) => ({ t: 'error', msg: e.message })); assert.equal(r.t, 'error'); }
const good = await handle({ op: 'join', code, nick: 'Meera', pin: p2pin, client: 'c2x' }); assert.equal(good.t, 'state'); ok('right PIN after 4 misses still works');
await handle({ op: 'join', code, nick: 'Meera', pin: wrong, client: 'c2y' }).catch(() => {});
const locked = await handle({ op: 'join', code, nick: 'Meera', pin: p2pin, client: 'c2y' }).catch((e) => ({ t: 'error', msg: e.message })); assert.match(locked.msg, /locked/); ok('fifth wrong PIN locks remote rejoin');
const orig = await handle({ op: 'poll', code, token: p2.you.token, client: 'c2x' }); assert.equal(orig.t, 'state'); ok('original device token still works after lockout');

// 7. Play the one-day match with humans pressing ready and timers running out.
const seats = [{ token: hTok, client: 'c1' }, { token: p2.you.token, client: 'c2x' }];
const phasesSeen = [];
for (let i = 0; i < 400 && s.room.state === 'game'; i++) {
  adv(1500);
  for (const p of seats) {
    s = await handle({ op: 'poll', code, token: p.token, client: p.client, v: 0 });
    if (s.t !== 'state') continue;
    const g = s.game; if (!phasesSeen.includes(g.phase)) phasesSeen.push(g.phase);
    const me = g.me;
    if (g.phase === 'taiyaari' && me.role === 'G' && !g.ready[me.seat]) {
      const r = await handle({ op: 'act', code, token: p.token, client: p.client, a: { type: 'wanted', lines: g.wanted.map((l) => ({ comm: l.comm, qty: l.qty, min: l.min, max: l.max })) } }).catch((e) => ({ t: 'error', msg: e.message }));
      assert.notEqual(r.t, 'error', r.msg);
    }
    if (g.phase === 'boli' && me.role === 'D' && !g.ready[me.seat]) {
      const lot = g.lots[0];
      if (lot) { const price = Math.round(100); await handle({ op: 'act', code, token: p.token, client: p.client, a: { type: 'bids', bids: [{ lotId: lot.id, qty: 99999, price }] } }).catch((e) => console.log('    (expected refusal)', e.message)); }
    }
    if (!g.ready[me.seat] && g.phase !== 'report') await handle({ op: 'act', code, token: p.token, client: p.client, a: { type: 'ready', value: true } });
  }
}
assert.equal(s.room.state, 'done'); assert.ok(s.game.audit); ok('one-day match runs to the audit and report: ' + phasesSeen.join(' → '));
console.log('  final:', s.game.audit.after.map((r) => `${s.room.seats[r.seat].nick}(${r.role}) ${r.score.toFixed(1)}`).join(', '), '| ending', s.game.audit.ending);

// 8. Away player: autopilot + bot takeover across days (3-day room)
const h2 = await handle({ op: 'create', nick: 'Solo', size: 4, days: 3, pace: 'brisk', client: 'z1' });
const away = await handle({ op: 'join', code: h2.room.code, nick: 'Ghost', client: 'z2' });
await handle({ op: 'start', fill: true, code: h2.room.code, token: h2.you.token, client: 'z1' });
adv(4100);
let s2;
for (let i = 0; i < 600; i++) { adv(2000); s2 = await handle({ op: 'poll', code: h2.room.code, token: h2.you.token, client: 'z1', v: 0 }); if (s2.room.state !== 'game') break; }
const ghost = s2.room.seats.find((x) => x.nick === 'Ghost');
assert.equal(s2.room.state, 'done'); assert.ok(ghost.bot && ghost.takeover); ok('away seat is autopiloted, then a bot takes over after two days');
const back = await handle({ op: 'resume', code: h2.room.code, token: away.you.token, client: 'z2' });
assert.equal(back.room.seats.find((x) => x.nick === 'Ghost').bot, false); ok('returning player takes the seat back');

// 9. End-match vote needs a majority of humans
const h3 = await handle({ op: 'create', nick: 'A', size: 4, days: 6, client: 'v1' });
const v2 = await handle({ op: 'join', code: h3.room.code, nick: 'B', client: 'v2' });
await handle({ op: 'start', fill: true, code: h3.room.code, token: h3.you.token, client: 'v1' }); adv(4100);
let e1 = await handle({ op: 'endVote', code: h3.room.code, token: h3.you.token, client: 'v1' }); assert.equal(e1.room.state, 'game');
let e2 = await handle({ op: 'endVote', code: h3.room.code, token: v2.you.token, client: 'v2' }); assert.equal(e2.room.state, 'void'); ok('end vote: 1 of 2 humans is not enough, 2 of 2 voids the match');


// 10. Host closes a room: everyone is told, the code is free
const h4 = await handle({ op: 'create', nick: 'Host', size: 4, days: 1, client: 'w1' });
const w2 = await handle({ op: 'join', code: h4.room.code, nick: 'Guest', client: 'w2' });
const nc = await handle({ op: 'close', code: h4.room.code, token: w2.you.token, client: 'w2' }).catch((e) => ({ t: 'error' })); assert.equal(nc.t, 'error'); ok('only the host can close');
const cl = await handle({ op: 'close', code: h4.room.code, token: h4.you.token, client: 'w1' }); assert.equal(cl.t, 'closed');
const gp = await handle({ op: 'poll', code: h4.room.code, token: w2.you.token, client: 'w2' }); assert.equal(gp.t, 'gone'); assert.match(gp.msg, /host closed/); ok('host closes the room, the guest is told');

// 11. Open rooms list and the 50-room cap
const list0 = await handle({ op: 'rooms' });
const lobbyOpen = list0.open.find((x) => x.code === h4.room.code); assert.ok(!lobbyOpen); ok('closed room is gone from the open list (' + list0.open.length + ' open, ' + list0.active + ' active)');
const made = [];
for (let i = list0.active; i < 50; i++) made.push(await handle({ op: 'create', nick: 'R' + i, size: 4, days: 1, client: 'cap' + i }));
const full = await handle({ op: 'create', nick: 'Late', client: 'late' }).catch((e) => ({ t: 'error', msg: e.message })); assert.equal(full.t, 'error'); ok('51st room refused: ' + full.msg);
const pr = await handle({ op: 'create', nick: 'Solo', practice: true, client: 'p' }); assert.equal(pr.t, 'state'); ok('practice games never take a slot');
const list1 = await handle({ op: 'rooms' }); assert.equal(list1.active, 50); assert.ok(list1.open.length >= 1); ok('open rooms list shows waiting rooms');
await handle({ op: 'close', code: made[0].room.code, token: made[0].you.token, client: made[0].you.token && 'cap' + list0.active });
const again = await handle({ op: 'create', nick: 'Late', client: 'late' }); assert.equal(again.t, 'state'); ok('closing a room frees a slot for the next group');
adv(4 * 60e3);
const list2 = await handle({ op: 'rooms' }); assert.ok(list2.active < 50); ok('idle rooms stop holding slots after 3 minutes');

console.log(`\n${pass} checks passed`);
Date.now = realNow;

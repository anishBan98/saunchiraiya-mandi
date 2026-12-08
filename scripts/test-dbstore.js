// Rooms over the hosted page's shared database: a fake db with network delay and leases,
// several "browsers" playing one room at once. Checks that no move is lost and the room fits a document.
import assert from 'node:assert/strict';
import { handle } from '../public/js/core/rooms.js';
import { dbStore } from '../public/js/core/dbstore.js';

const docs = new Map(); const leases = new Map();
const lag = () => new Promise((r) => setTimeout(r, 5 + Math.random() * 25));
let calls = 0;
const snap = (id, v) => ({ id, exists: v !== undefined, data: () => (v === undefined ? undefined : Object.freeze(structuredClone(v))), metadata: { fromCache: false, hasPendingWrites: false } });
const fakeDb = {
  doc(path) {
    const segs = path.split('/'); assert.equal(segs.length % 2, 0, 'document paths have even segments: ' + path);
    for (const s of segs) assert.match(s, /^[A-Za-z0-9_\-.~:@+]+$/);
    return {
      async get() { calls++; await lag(); return snap(segs.at(-1), docs.get(path)); },
      async set(v) { calls++; await lag(); const n = JSON.stringify(v).length; assert.ok(n < 256 * 1024, 'document too large: ' + n); docs.set(path, structuredClone(v)); },
      async delete() { calls++; await lag(); docs.delete(path); },
      async acquire({ holder, ttlMs }) {
        calls++; await lag();
        const l = leases.get(path); const now = Date.now();
        if (l && l.exp > now && l.holder !== holder) return { acquired: false, expiresAt: new Date(l.exp).toISOString() };
        const exp = now + Math.max(1000, ttlMs || 30000); leases.set(path, { holder, exp });
        return { acquired: true, holder, expiresAt: new Date(exp).toISOString() };
      },
    };
  },
  collection(path) {
    const q = { filters: [], n: 1000 };
    const api = {
      where(f, op, v) { q.filters.push([f, op, v]); return api; },
      limit(n) { q.n = n; return api; },
      async get() {
        calls++; await lag();
        const out = [...docs.entries()].filter(([k]) => k.startsWith(path + '/') && k.split('/').length === path.split('/').length + 1)
          .filter(([, v]) => q.filters.every(([f, op, x]) => (op === '>' ? v[f] > x : true))).slice(0, q.n).map(([k, v]) => snap(k.split('/').at(-1), v));
        return { docs: out, size: out.length, empty: !out.length };
      },
    };
    return api;
  },
};
const st = dbStore(fakeDb);
let pass = 0; const ok = (m) => { pass++; console.log('  ✓ ' + m); };
const H = (b) => handle(b, st).catch((e) => ({ t: 'error', msg: e.message }));

const h = await H({ op: 'create', nick: 'Anish', size: 4, days: 1, pace: 'brisk', client: 'a' });
assert.equal(h.t, 'state'); const code = h.room.code; ok('room created in the shared db: ' + code);
const list = await H({ op: 'rooms' }); assert.equal(list.open[0].code, code); assert.equal(list.open[0].host, 'Anish'); ok('room shows on the open list');
// Three friends join at the same moment from three browsers.
const js = await Promise.all(['Meera', 'Ravi', 'Gulnaz'].map((n, i) => H({ op: 'join', code, nick: n, client: 'j' + i })));
js.forEach((j) => assert.equal(j.t, 'state', j.msg));
const after = await H({ op: 'poll', code, token: h.you.token, client: 'a', v: 0 });
assert.equal(after.room.seats.length, 4); ok('three simultaneous joins all land: ' + after.room.seats.map((s) => s.nick).join(', '));
const full = await H({ op: 'rooms' }); assert.ok(!full.open.find((x) => x.code === code)); ok('a full room leaves the open list');
const s0 = await H({ op: 'start', code, token: h.you.token, client: 'a' }); assert.ok(s0.room.startAt); ok('host starts');
await new Promise((r) => setTimeout(r, 3100));
const players = [{ token: h.you.token, client: 'a' }, ...js.map((j, i) => ({ token: j.you.token, client: 'j' + i }))];
const g = await Promise.all(players.map((p) => H({ op: 'poll', code, ...p, v: 0 })));
assert.equal(g[0].room.state, 'game'); assert.equal(g.map((x) => x.game.me.role).sort().join(''), 'DGKM'); ok('roles dealt at random: ' + g.map((x, i) => x.room.seats[i].nick + '=' + x.game.me.role).join(' '));
// Everyone taps ready at once: no tap may be lost.
const r1 = await Promise.all(players.map((p) => H({ op: 'act', code, ...p, a: { type: 'ready', value: true } })));
r1.forEach((x) => assert.notEqual(x.t, 'error', x.msg));
const chk = await H({ op: 'poll', code, ...players[0], v: 0 });
if (chk.game.phase === 'reveal') console.log(r1.map((x) => x.t + ' ' + (x.msg || '')), JSON.parse(docs.get('kv/room:' + code).v).match.P.map((p) => p.ready)); assert.notEqual(chk.game.phase, 'reveal'); ok('four simultaneous ready taps all counted, phase moved to ' + chk.game.phase);
const sz = JSON.stringify(docs.get('kv/room:' + code)).length; ok(`room document ${Math.round(sz / 1024)} KB of 256 KB`);
const c = await H({ op: 'close', code, token: h.you.token, client: 'a' }); assert.equal(c.t, 'closed');
const gone = await H({ op: 'poll', code, ...players[1] }); assert.equal(gone.t, 'gone'); ok('host closes, friends are told: ' + gone.msg);
console.log(`\n${pass} checks passed · ${calls} db calls`);

// Room storage on the page's shared database, for the hosted game link.
// Every viewer's browser runs the same rooms code; the database is the shared table they all play at.
//   kv/<key>      { v, exp }        rooms ("room:K7QM"), cool-down markers ("rest:K7QM")
//   index/<code>  { ...summary, exp } one line per room, for the open-rooms list and the 50-room cap
//   locks/<code>  { holder, until }  one writer at a time per room
const seg = (k) => String(k).replace(/[^A-Za-z0-9_\-.~:@+]/g, '_');
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function retry(fn) {
  try { return await fn(); } catch (e) {
    if (e && e.code === 'unavailable') { await pause(200 + Math.random() * 400); return fn(); }
    throw e;
  }
}

export function dbStore(db) {
  const kv = (k) => db.doc('kv/' + seg(k));
  return {
    kind: 'db',
    async get(k) {
      const s = await retry(() => kv(k).get());
      if (!s.exists) return null;
      const d = s.data();
      if (d.exp && d.exp < Date.now()) return null;
      return d.v ?? null;
    },
    async set(k, v, ttlSec) { await retry(() => kv(k).set({ v, exp: Date.now() + ttlSec * 1000 })); return 'OK'; },
    async del(k) { await retry(() => kv(k).delete()); return 1; },
    // A small two-step mutex: claim the room's lock document, wait out any write in flight, then check
    // the claim stuck. Released straight after the move, so the next player waits only as long as needed.
    async lock(code, holder) {
      const ref = db.doc('locks/' + seg(code));
      const s1 = await retry(() => ref.get());
      const d = s1.exists ? s1.data() : null;
      if (d && d.holder && d.holder !== holder && d.until > Date.now()) return { acquired: false, expiresAt: new Date(Date.now() + 120 + Math.random() * 120).toISOString() };
      await retry(() => ref.set({ holder, until: Date.now() + 6000 }));
      await pause(140);
      const s2 = await retry(() => ref.get());
      if (s2.exists && s2.data().holder === holder) return true;
      return { acquired: false, expiresAt: new Date(Date.now() + 100 + Math.random() * 150).toISOString() };
    },
    async unlock(code, holder) {
      const ref = db.doc('locks/' + seg(code));
      await retry(() => ref.set({ holder: null, until: 0, by: holder }));
    },
    async idxPut(code, v, ttlSec) { await retry(() => db.doc('index/' + seg(code)).set({ ...v, exp: Date.now() + ttlSec * 1000 })); },
    async idxDel(code) { await retry(() => db.doc('index/' + seg(code)).delete()); },
    async idxAll() {
      const snap = await retry(() => db.collection('index').where('exp', '>', Date.now()).limit(300).get());
      return snap.docs.map((d) => d.data());
    },
  };
}

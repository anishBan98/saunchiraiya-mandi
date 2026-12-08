// Rooms that live on the host's phone.
// The host's browser runs the same rooms code the server would, and every friend's phone talks to it
// directly over WebRTC. PeerJS's free public broker only introduces the phones to each other.
// No server of ours, no database, no quota.
import { handle } from './rooms.js';

const PREFIX = 'saunchiraiya-mandi-v1-';
const KEY = 'sm_p2p_room';
const cfg = () => ({ debug: 0, ...(window.SM_PEER || {}) });

let libP = null;
function lib() {
  if (window.Peer) return Promise.resolve(window.Peer);
  libP ||= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = new URL('../../vendor/peerjs.min.js', import.meta.url).href;
    s.onload = () => res(window.Peer); s.onerror = () => { libP = null; rej(new Error('Could not load the connection kit. Check your internet.')); };
    document.head.appendChild(s);
  });
  return libP;
}

// ---------- The host's room store: memory, mirrored to this phone so a reload keeps the game ----------
function hostStore() {
  const mem = new Map(); const idx = new Map();
  try { const saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved) { for (const [k, v] of saved.kv) mem.set(k, v); for (const [k, v] of saved.idx) idx.set(k, v); } } catch { /* fresh */ }
  let t = 0;
  const persist = () => { clearTimeout(t); t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify({ kv: [...mem], idx: [...idx] })); } catch { /* full */ } }, 150); };
  const get = (k) => { const e = mem.get(k); if (!e) return null; if (e.exp && e.exp < Date.now()) { mem.delete(k); return null; } return e.v; };
  let lock = Promise.resolve();
  return {
    kind: 'p2p',
    get: async (k) => get(k),
    set: async (k, v, ttl) => { mem.set(k, { v, exp: Date.now() + ttl * 1000 }); persist(); return 'OK'; },
    del: async (k) => { mem.delete(k); persist(); return 1; },
    // One phone, one thread: a simple queue is a perfect lock.
    setNX: async (k, v, ttlMs) => { if (get(k) != null) return false; mem.set(k, { v, exp: Date.now() + ttlMs }); return true; },
    idxPut: async (c, v) => { idx.set(c, v); persist(); },
    idxDel: async (c) => { idx.delete(c); persist(); },
    idxAll: async () => [...idx.values()],
    run(fn) { const p = lock.then(fn, fn); lock = p.catch(() => {}); return p; },
    flush() { clearTimeout(t); try { localStorage.setItem(KEY, JSON.stringify({ kv: [...mem], idx: [...idx] })); } catch { /* full */ } },
    clear() { mem.clear(); idx.clear(); localStorage.removeItem(KEY); },
  };
}

// ---------- Host ----------
let host = null; // { code, peer, store, conns:Set }
const hostHandle = (body) => host.store.run(() => handle(body, host.store));

function listen(code, store) {
  return lib().then((Peer) => new Promise((res, rej) => {
    const peer = new Peer(PREFIX + code, cfg());
    const conns = new Set();
    let opened = false;
    peer.on('open', () => { opened = true; res({ code, peer, store, conns }); });
    peer.on('connection', (c) => {
      conns.add(c);
      c.on('data', async (m) => {
        if (!m || typeof m !== 'object' || !m.id) return;
        let out; try { out = await hostHandle({ ...(m.body || {}), code }); } catch (e) { out = { t: 'error', msg: e.message }; }
        try { c.send({ id: m.id, res: out }); } catch { /* gone */ }
      });
      c.on('close', () => conns.delete(c));
    });
    peer.on('disconnected', () => { if (opened && !peer.destroyed) setTimeout(() => { try { peer.reconnect(); } catch { /* retry later */ } }, 1500); });
    peer.on('error', (e) => { if (!opened) { peer.destroy(); rej(e); } });
  }));
}

// The host creates the room on their own phone, then claims the code with the broker.
export async function hostCreate(body) {
  for (let tries = 0; tries < 4; tries++) {
    const store = hostStore(); store.clear();
    const res = await store.run(() => handle({ ...body, op: 'create' }, store)).catch((e) => ({ t: 'error', msg: e.message }));
    if (res.t !== 'state') return res;
    try { stopHosting(); host = await listen(res.room.code, store); store.flush(); return res; } catch (e) {
      if (e?.type === 'unavailable-id') continue; // another room somewhere has this code: draw again
      return { t: 'error', msg: brokerMsg(e) };
    }
  }
  return { t: 'error', msg: 'Could not reserve a room code. Try again.' };
}

// After a reload: if this phone was hosting, open the same room again under the same code.
export async function hostResume(code) {
  if (host?.code === code) return true;
  const store = hostStore();
  if (!(await store.get('room:' + code))) return false;
  for (let i = 0; i < 12; i++) {
    try { host = await listen(code, store); return true; } catch (e) {
      if (e?.type !== 'unavailable-id') throw new Error(brokerMsg(e));
      await new Promise((r) => setTimeout(r, 2500)); // the broker still remembers the old tab: wait for it to let go
    }
  }
  throw new Error('Your room is still open in another tab or on another device.');
}
export function isHosting(code) { return !!host && host.code === code; }
export function stopHosting(clear = false) { if (host) { try { host.peer.destroy(); } catch { /* fine */ } if (clear) host.store.clear(); host = null; } }

// ---------- Guest ----------
let link = null; // { code, peer, conn, wait:Map }
let seq = 0;
function connect(code) {
  if (link && link.code === code && link.conn.open) return Promise.resolve(link);
  if (link) { try { link.peer.destroy(); } catch { /* fine */ } link = null; }
  return lib().then((Peer) => new Promise((res, rej) => {
    const peer = new Peer(cfg());
    const fail = (msg) => { try { peer.destroy(); } catch { /* fine */ } rej(new Error(msg)); };
    const timer = setTimeout(() => fail(`Could not reach room ${code}. Is the host’s game open?`), 12000);
    peer.on('error', (e) => { clearTimeout(timer); fail(e?.type === 'peer-unavailable' ? `No room with code ${code} is open right now. The host’s game must be open.` : brokerMsg(e)); });
    peer.on('open', () => {
      const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      const L = { code, peer, conn, wait: new Map() };
      conn.on('open', () => { clearTimeout(timer); link = L; res(L); });
      conn.on('data', (m) => { const w = L.wait.get(m?.id); if (w) { L.wait.delete(m.id); w(m.res); } });
      conn.on('close', () => { for (const w of L.wait.values()) w({ t: 'error', msg: 'Lost the host for a moment. Reconnecting…', soft: true }); L.wait.clear(); if (link === L) link = null; });
      conn.on('error', () => {});
    });
  }));
}
export async function guestCall(code, body, ms = 9000) {
  let L;
  try { L = await connect(code); } catch (e) { return { t: 'error', msg: e.message, soft: body.op === 'poll' }; }
  const id = 'r' + (++seq);
  return new Promise((res) => {
    const to = setTimeout(() => { L.wait.delete(id); res({ t: 'error', msg: 'The host’s phone is slow to answer. Trying again…', soft: true }); }, ms);
    L.wait.set(id, (r) => { clearTimeout(to); res(r); });
    try { L.conn.send({ id, body }); } catch { clearTimeout(to); L.wait.delete(id); res({ t: 'error', msg: 'Lost the host for a moment. Reconnecting…', soft: true }); }
  });
}
export function hostCall(body) { return hostHandle({ ...body, code: host.code }); }

function brokerMsg(e) {
  const t = e?.type;
  if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') return 'Could not reach the matchmaking service. Check your internet and try again.';
  if (t === 'browser-incompatible') return 'This browser cannot hold a room. Try Chrome or Safari.';
  return e?.message || 'Connection problem. Try again.';
}

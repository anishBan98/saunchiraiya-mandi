// Storage for rooms. On Vercel: Upstash Redis over REST (env injected by the Vercel Marketplace integration).
// Locally (and in tests): an in-memory map with the same interface.

const ENV = typeof process !== 'undefined' && process.env ? process.env : {};
const URL_ = ENV.KV_REST_API_URL || ENV.UPSTASH_REDIS_REST_URL;
const TOKEN = ENV.KV_REST_API_TOKEN || ENV.UPSTASH_REDIS_REST_TOKEN;
export const misconfigured = !!ENV.VERCEL && !(URL_ && TOKEN);

async function redis(cmd) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  if (!r.ok) throw new Error('Store error ' + r.status);
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

const mem = globalThis.__sm_mem || (globalThis.__sm_mem = new Map());
function memGet(k) { const e = mem.get(k); if (!e) return null; if (e.exp && e.exp < Date.now()) { mem.delete(k); return null; } return e.v; }

export const store = URL_ && TOKEN ? {
  kind: 'redis',
  get: (k) => redis(['GET', k]),
  set: (k, v, ttlSec) => redis(['SET', k, v, 'EX', String(ttlSec)]),
  setNX: async (k, v, ttlMs) => (await redis(['SET', k, v, 'NX', 'PX', String(ttlMs)])) === 'OK',
  del: (k) => redis(['DEL', k]),
} : {
  kind: 'memory',
  get: async (k) => memGet(k),
  set: async (k, v, ttlSec) => { mem.set(k, { v, exp: Date.now() + ttlSec * 1000 }); return 'OK'; },
  setNX: async (k, v, ttlMs) => { if (memGet(k) != null) return false; mem.set(k, { v, exp: Date.now() + ttlMs }); return true; },
  del: async (k) => { mem.delete(k); return 1; },
};

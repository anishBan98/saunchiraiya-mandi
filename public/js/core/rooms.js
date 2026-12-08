// Rooms for Saunchiraiya Mandi. Stateless request handling: every request loads the room,
// lazily advances the clock (phases, bots, autopilot), applies the action and saves.
import { Match } from './engine.js';
import { botAct } from './bots.js';
import { store } from './store.js';
import { AVATARS, BOT_NAMES } from '../data.js';

const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const BLOCKED = ['FUCK', 'SHIT', 'CUNT', 'DICK', 'PISS', 'KILL', 'RAPE', 'NAZI', 'SEXY', 'PORN', 'GAND', 'CHUT', 'LUND', 'BSDK', 'BHEN', 'RAND'];
const TTL = 4 * 3600;            // a room lives at most 4 hours in the store
const AWAY_MS = 20000;           // no poll for 20 s = Away
const SEEN_REFRESH = 8000;
const LOBBY_MAX = 20 * 60e3;
// Web Crypto works in browsers and in Node 18+, so the same rooms code runs on Vercel and in practice mode.
const rnd32 = () => globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
const crypto = { randomInt: (a, b) => (b === undefined ? Math.floor((rnd32() / 4294967296) * a) : a + Math.floor((rnd32() / 4294967296) * (b - a))) };
const tok = () => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(16).padStart(2, '0')).join('');
const clean = (s, n = 16) => String(s || '').replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const key = (c) => 'room:' + c;

export class GameError extends Error {}
const fail = (m) => { throw new GameError(m); };

async function load(st, code) {
  const raw = await st.get(key(code));
  if (!raw) return null;
  const r = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (r.match) r.match = Match.from(r.match);
  return r;
}
export const MAX_ROOMS = 50;      // rooms open at once; 4-character codes give ~920k combinations, the cap is about load
const ACTIVE_MS = 3 * 60e3;      // a room nobody has touched for 3 minutes no longer holds a slot
function summary(r, now) {
  const host = r.seats[hostIndex(r, now)];
  return { code: r.code, state: r.state, size: r.size, days: r.days, pace: r.pace, filled: r.seats.length,
    humans: r.seats.filter((x) => !x.isBot).length, host: host ? host.nick : '', avatar: host ? host.avatar : '', touched: now, created: r.created };
}
const live = (x, now) => x && ['lobby', 'game'].includes(x.state) && now - (x.touched || 0) < ACTIVE_MS;
async function save(st, r, now = Date.now()) {
  r.version = (r.version || 0) + 1;
  await st.set(key(r.code), JSON.stringify(r), TTL);
  if (st.idxPut && !r.practice) await st.idxPut(r.code, summary(r, now), TTL).catch(() => {});
}
async function drop(st, code) { await st.del(key(code)); if (st.idxDel) await st.idxDel(code).catch(() => {}); }
export async function openRooms(st = store, now = Date.now()) {
  const all = st.idxAll ? await st.idxAll() : [];
  const alive = all.filter((x) => live(x, now));
  return { t: 'rooms', now, max: MAX_ROOMS, active: alive.length,
    open: alive.filter((x) => x.state === 'lobby' && x.filled < x.size).sort((a, b) => b.touched - a.touched).slice(0, 30)
      .map((x) => ({ code: String(x.code).slice(0, 4), host: clean(x.host), avatar: AVATARS.some((a) => a.id === x.avatar) ? x.avatar : AVATARS[0].id, filled: +x.filled || 0, size: +x.size || 4, days: +x.days || 6, pace: ['brisk', 'standard', 'relaxed'].includes(x.pace) ? x.pace : 'standard' })) };
}

async function withLock(st, code, fn, holder) {
  const id = (holder ? holder + '-' : '') + tok();
  const t0 = Date.now();
  while (Date.now() - t0 < 9000) {
    const got = st.lock ? await st.lock(code, id) : await st.setNX('lock:' + code, id, 5000);
    if (got === true || got?.acquired) {
      try { return await fn(); } finally { if (st.unlock) await st.unlock(code, id).catch(() => {}); else await st.del('lock:' + code); }
    }
    const wait = got?.expiresAt ? Math.min(1500, Math.max(40, Date.parse(got.expiresAt) - Date.now())) : 60;
    await new Promise((res) => setTimeout(res, wait + Math.random() * 80));
  }
  fail('The mandi is busy. Try again.');
}

async function newCode(st) {
  for (let i = 0; i < 60; i++) {
    let c = ''; for (let j = 0; j < 4; j++) c += ALPHA[crypto.randomInt(ALPHA.length)];
    if (BLOCKED.some((w) => c.includes(w))) continue;
    const old = await st.get(key(c));
    if (old) { let o = null; try { o = typeof old === 'string' ? JSON.parse(old) : old; } catch { /* unreadable: treat as taken */ } if (!o || !['done', 'void'].includes(o.state)) continue; }
    if (await st.get('rest:' + c)) continue;
    return c;
  }
  fail('No room codes free right now.');
}

// ---------- Room model ----------
function makeSeat(nick, avatar, isBot = false, botStyle, now = Date.now()) {
  return { nick, avatar, isBot, botStyle, token: tok(), pin: String(crypto.randomInt(1000, 10000)), pinFails: 0, pinLocked: false, lastSeen: now, client: null, awayDays: 0, takeover: false, left: false };
}
const isAway = (s, now) => !s.isBot && (s.left || now - (s.lastSeen || 0) > AWAY_MS);
const hostIndex = (r, now) => { const i = r.seats.findIndex((s) => !s.isBot && !s.left && !isAway(s, now)); return i >= 0 ? i : r.seats.findIndex((s) => !s.isBot && !s.left); };

function fillBots(r) {
  const used = new Set(r.seats.map((s) => s.nick.toLowerCase()));
  const styles = ['balanced', 'cautious', 'sharp'];
  const gOf = (s) => AVATARS.find((a) => a.id === s.avatar)?.g;
  while (r.seats.length < r.size) {
    const fem = r.seats.filter((s) => gOf(s) === 'f').length, men = r.seats.length - fem;
    const g = fem <= men ? 'f' : 'm';
    const pool = BOT_NAMES[g].filter((n) => !used.has(n.toLowerCase()));
    const name = pool[crypto.randomInt(pool.length)]; used.add(name.toLowerCase());
    const free = AVATARS.filter((a) => a.g === g && !r.seats.some((s) => s.avatar === a.id));
    const avatar = (free.length ? free[crypto.randomInt(free.length)] : AVATARS.filter((a) => a.g === g)[crypto.randomInt(4)]).id;
    r.seats.push(makeSeat(name, avatar, true, styles[r.seats.length % 3]));
  }
}

function startMatch(r, now) {
  const scale = { brisk: 0.6, standard: 1, relaxed: 1.4 }[r.pace] || 1;
  r.match = new Match({ seats: r.seats.map(() => ({})), days: r.days, timerScale: scale, seed: crypto.randomInt(2 ** 31) });
  r.match.names = r.seats.map((s) => s.nick);
  r.state = 'game'; r.startAt = null;
  r.seats.forEach((s, i) => { if (s.isBot) r.match.P[i].ready = true; });
  r.match.log('The clock strikes. Shutters go up across Saunchiraiya.', 'story');
  r.phaseStart = now; r.deadline = now + 20000; r.botDue = {}; r.botDone = {};
}

function phaseStart(r, now) {
  const m = r.match, ph = m.phase;
  const idle = { taiyaari: ['D'], boli: ['K', 'G', 'M'], bazaar: ['G'] }[ph] || [];
  m.P.forEach((P) => { if (idle.includes(P.role) || (ph === 'kaamkaaj' && m.day >= m.days) || ph === 'report') P.ready = true; });
  r.botDue = {}; r.botDone = {};
  r.seats.forEach((s, i) => { if (s.isBot) r.botDue[i] = now + 1200 + crypto.randomInt(2800); });
  r.phaseStart = now;
  const secs = ph === 'audit' ? 25 : ph === 'report' ? 0 : m.phaseSecs(ph);
  r.deadline = now + secs * 1000;
}

function newDay(r) {
  r.seats.forEach((s) => {
    if (!s.isBot && isAway(s, Date.now())) {
      s.awayDays++;
      if (s.awayDays >= 2) { s.isBot = true; s.takeover = true; s.botStyle = 'cautious'; r.match.log(`${s.nick} has been away two market days: a bot keeps the stall open until they return.`, 'info'); }
    }
  });
}

// Advance the room clock. Returns true if anything changed.
export function tick(r, now) {
  let changed = false;
  if (r.state === 'lobby') {
    if (r.startAt && now >= r.startAt && r.seats.length === r.size) { startMatch(r, now); return true; }
    return false;
  }
  if (r.state !== 'game') return false;
  const m = r.match;
  for (let guard = 0; guard < 3; guard++) {
    if (m.phase === 'report') { r.state = 'done'; r.doneAt = now; return true; }
    // Bots act when their thinking time is up.
    for (const [i, due] of Object.entries(r.botDue || {})) {
      if (!r.botDone[i] && now >= due && r.seats[i]?.isBot && m.phase !== 'reveal' && m.phase !== 'audit') {
        botAct(m, +i, r.seats[i].botStyle || 'balanced'); r.botDone[i] = true; changed = true;
      }
    }
    const allReady = m.P.every((P, i) => P.ready || isAway(r.seats[i], now));
    const anyHere = r.seats.some((s) => !s.isBot && !isAway(s, now));
    if (now < r.deadline && !(allReady && anyHere)) break;
    // Away humans get the safe autopilot for whatever they did not do.
    r.seats.forEach((s, i) => { if (!s.isBot && isAway(s, now) && ['taiyaari', 'boli', 'bazaar'].includes(m.phase)) botAct(m, i, 'autopilot'); });
    // Bots that have not acted yet act now.
    r.seats.forEach((s, i) => { if (s.isBot && !r.botDone?.[i] && !['reveal', 'audit', 'report'].includes(m.phase)) { botAct(m, i, s.botStyle || 'balanced'); r.botDone[i] = true; } });
    const day = m.day;
    m.endPhase();
    if (m.day !== day) newDay(r);
    phaseStart(r, now);
    changed = true;
    if (m.phase === 'report') { r.state = 'done'; r.doneAt = now; break; }
  }
  return changed;
}

function needsTick(r, seat, now) {
  if (seat != null && r.seats[seat] && now - (r.seats[seat].lastSeen || 0) > SEEN_REFRESH) return true;
  if (r.state === 'lobby') return !!(r.startAt && now >= r.startAt);
  if (r.state !== 'game') return false;
  if (now >= r.deadline) return true;
  for (const [i, due] of Object.entries(r.botDue || {})) if (!r.botDone[i] && now >= due) return true;
  const m = r.match;
  if (m.P.every((P, i) => P.ready || isAway(r.seats[i], now))) return true;
  return false;
}

export function view(r, seat, now) {
  const s = r.seats[seat];
  return {
    t: 'state', v: r.version, now,
    room: {
      code: r.code, size: r.size, days: r.days, pace: r.pace, state: r.state, deadline: r.deadline, phaseStart: r.phaseStart, startAt: r.startAt, created: r.created,
      endVotes: (r.endVotes || []).length,
      seats: r.seats.map((x, i) => ({ i, nick: x.nick, avatar: x.avatar, bot: !!x.isBot, takeover: !!x.takeover, away: isAway(x, now), host: hostIndex(r, now) === i, role: r.match ? r.match.P[i].role : null })),
    },
    you: s ? { seat, host: hostIndex(r, now) === seat, pin: r.match ? s.pin : null, token: s.token, nick: s.nick, voted: (r.endVotes || []).includes(seat) } : null,
    game: r.match ? r.match.view(seat) : null,
  };
}

function seatOf(r, token) { const i = r.seats.findIndex((s) => s.token === token); if (i < 0) fail('Your seat was not found in this room.'); return i; }

function claim(r, seat, client, now) {
  const s = r.seats[seat];
  s.client = client; s.lastSeen = now; s.left = false; s.awayDays = 0;
  if (s.takeover) { s.isBot = false; s.takeover = false; r.match?.log(`${s.nick} is back at their stall.`, 'info'); }
}

// ---------- Request handler ----------
export async function handle(body, st = store) {
  const now = Date.now();
  const op = body.op;
  const code = String(body.code || '').toUpperCase().trim().slice(0, 4);
  const client = String(body.client || '').slice(0, 40);

  if (op === 'create') {
    const nick = clean(body.nick); if (!nick) fail('Pick a nickname first.');
    const size = [4, 5, 6].includes(+body.size) ? +body.size : 4;
    const days = [1, 3, 6].includes(+body.days) ? +body.days : 6;
    const pace = ['brisk', 'standard', 'relaxed'].includes(body.pace) ? body.pace : 'standard';
    if (!body.practice && st.idxAll) {
      const { active } = await openRooms(st, now);
      if (active >= MAX_ROOMS) fail(`All ${MAX_ROOMS} mandi rooms are full right now. Join an open room, try again in a few minutes, or play with bots.`);
    }
    const c = await newCode(st);
    const r = { code: c, size, days, pace, state: 'lobby', created: now, version: 0, seats: [], endVotes: [], match: null, practice: !!body.practice };
    const seat = makeSeat(nick, AVATARS.some((a) => a.id === body.avatar) ? body.avatar : AVATARS[0].id, false, null, now);
    seat.client = client; r.seats.push(seat);
    await save(st, r);
    return view(r, 0, now);
  }

  if (op === 'rooms') return openRooms(st, now);
  if (op === 'peek') {
    const r = await load(st, code);
    return { t: 'peek', code, exists: !!r, state: r?.state, size: r?.size, filled: r?.seats.length, days: r?.days };
  }

  if (!/^[A-Z0-9]{4}$/.test(code)) fail('Room codes have 4 characters.');

  // Fast path for polls: read without the lock when nothing needs doing.
  if (op === 'poll') {
    const r = await load(st, code); if (!r) return (await st.get('rest:' + code)) === 'closed' ? { t: 'gone', msg: 'The host closed the room.' } : { t: 'gone' };
    if (!r.seats.some((x) => x.token === body.token)) return { t: 'gone' };
    const seat = seatOf(r, body.token);
    if (r.seats[seat].client && client && r.seats[seat].client !== client && now - r.seats[seat].lastSeen < AWAY_MS) return { t: 'kicked', msg: 'This seat is open on another device.' };
    if (!needsTick(r, seat, now)) return +body.v === r.version ? { t: 'same', v: r.version, now, deadline: r.deadline } : view(r, seat, now);
  }

  return withLock(st, code, async () => {
    const r = await load(st, code); if (!r) return op === 'poll' || op === 'resume' ? { t: 'gone' } : fail(`No room with code ${code}. Check the letters?`);
    let changed = tick(r, now);
    let seat = null;
    const out = (extra) => ({ ...view(r, seat, now), ...extra });

    switch (op) {
      case 'poll': case 'resume': {
        seat = seatOf(r, body.token);
        const s = r.seats[seat];
        if (op === 'poll' && s.client && client && s.client !== client && now - s.lastSeen < AWAY_MS) return { t: 'kicked', msg: 'This seat is open on another device.' };
        if (s.left && op === 'poll') return { t: 'left' };
        claim(r, seat, client, now); changed = true;
        break;
      }
      case 'join': {
        const nick = clean(body.nick); if (!nick) fail('Pick a nickname first.');
        const same = r.seats.findIndex((s) => s.nick.toLowerCase() === nick.toLowerCase() && (!s.isBot || s.takeover));
        if (r.state !== 'lobby') {
          if (same < 0) fail('That game has already started. To rejoin, use the same nickname and your PIN.');
          const s = r.seats[same];
          if (s.pinLocked) fail('Remote rejoin is locked for this seat. Use your original device.');
          if (!body.pin) return { t: 'needPin', code, nick };
          if (String(body.pin) !== s.pin) {
            s.pinFails++; if (s.pinFails >= 5) s.pinLocked = true; await save(st, r);
            fail(s.pinLocked ? 'Too many wrong PINs. Remote rejoin is locked for this seat.' : `Wrong PIN. ${5 - s.pinFails} tries left.`);
          }
          seat = same; claim(r, seat, client, now); changed = true; break;
        }
        if (same >= 0) {
          if (!isAway(r.seats[same], now) && r.seats[same].client !== client) fail('That nickname is taken in this room.');
          seat = same; claim(r, seat, client, now); changed = true; break;
        }
        if (r.seats.length >= r.size) fail('That room is full.');
        const avatar = AVATARS.some((a) => a.id === body.avatar) ? body.avatar : AVATARS[r.seats.length % AVATARS.length].id;
        const ns = makeSeat(nick, avatar, false, null, now); ns.client = client; r.seats.push(ns); seat = r.seats.length - 1;
        changed = true; break;
      }
      default: {
        seat = seatOf(r, body.token);
        const s = r.seats[seat];
        if (s.client && client && s.client !== client && now - s.lastSeen < AWAY_MS) return { t: 'kicked', msg: 'This seat is open on another device.' };
        s.lastSeen = now; s.client = client || s.client;
        const host = hostIndex(r, now) === seat;
        switch (op) {
          case 'avatar': if (r.state === 'lobby' && AVATARS.some((a) => a.id === body.avatar)) s.avatar = body.avatar; break;
          case 'bots':
            if (r.state !== 'lobby' || !host) fail('Only the host can call in bots.');
            fillBots(r); break;
          case 'start':
            if (r.state !== 'lobby' || !host) fail('Only the host can start the game.');
            if (body.fill) fillBots(r);
            if (r.seats.length < r.size) fail(`${r.size - r.seats.length} seat${r.size - r.seats.length > 1 ? 's are' : ' is'} still empty. Wait for friends or seat bots.`);
            r.startAt = now + 3000; break;
          case 'close':
            if (!host) fail('Only the host can close the room.');
            await drop(st, r.code); await st.set('rest:' + r.code, 'closed', 120); return { t: 'closed' };
          case 'kick': {
            if (r.state !== 'lobby' || !host) fail('Only the host can remove players, and only before the start.');
            const i = +body.seat; if (i === seat || !r.seats[i]) break;
            r.seats.splice(i, 1); r.startAt = null; seat = r.seats.findIndex((x) => x.token === body.token); break;
          }
          case 'leave':
            if (r.state === 'lobby') { r.seats.splice(seat, 1); r.startAt = null; await (r.seats.some((x) => !x.isBot) ? save(st, r) : drop(st, r.code)); return { t: 'left' }; }
            s.left = true; s.lastSeen = 0;
            if (!r.seats.some((x) => !x.isBot && !x.left)) { await drop(st, r.code); return { t: 'left' }; }
            await save(st, r); return { t: 'left' };
          case 'endVote': {
            if (r.state !== 'game') break;
            r.endVotes ||= [];
            const k = r.endVotes.indexOf(seat); if (k >= 0) r.endVotes.splice(k, 1); else r.endVotes.push(seat);
            const humans = r.seats.filter((x) => !x.isBot || x.takeover).length;
            if (r.endVotes.length > humans / 2) { r.state = 'void'; r.doneAt = now; r.match.log('The match was ended by a vote. No result is recorded.', 'info'); }
            break;
          }
          case 'act': {
            if (r.state === 'done') break; // the season ended while this screen was open: just hand back the final page
            if (r.state !== 'game') fail('The game is not running.');
            const res = r.match.act(seat, body.a || {});
            if (res.err) { await save(st, r); fail(res.err); }
            // An action can make everyone ready: let the clock run straight away.
            tick(r, now);
            break;
          }
          default: fail('Unknown request.');
        }
        changed = true;
      }
    }
    if (r.state === 'lobby' && now - r.created > LOBBY_MAX) { await drop(st, r.code); await st.set('rest:' + r.code, '1', 1800); return { t: 'gone' }; }
    if (changed) await save(st, r);
    return out();
  });
}

// Saunchiraiya Mandi client: screens, polling, drafts and actions.
import { AVATARS, ROLE_INFO, PHASES, COMMS, GRADES } from './data.js';
import { esc, rs, cname, sum, clamp, grade, corners, kpiBars, roleName } from './ui.js';
import { avatarSVG, emblem, produce, bird, lantern, uiIcon, cardBack, towerImg, BOARD_PATH, ROLE_COL } from './art.js';
import * as V from './phases.js';
import { play, buzz, isMuted, setMuted } from './sfx.js';
import { codex, coachStrip, closeIcon, backIcon, PHASE_ICON } from './guide.js';
import { landingView, hubView, startStory, stopStory, storyAct } from './landing.js';

const app = document.getElementById('app');
const toastEl = document.getElementById('toast');
const LS = { client: 'sm_client', seat: 'sm_seat', nick: 'sm_nick', avatar: 'sm_avatar', intro: 'sm_intro' };
const S = {
  screen: 'home', client: localStorage.getItem(LS.client) || (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)),
  saved: JSON.parse(localStorage.getItem(LS.seat) || 'null'),
  nick: localStorage.getItem(LS.nick) || '', avatar: localStorage.getItem(LS.avatar) || AVATARS[Math.floor(Math.random() * 8)].id,
  create: { size: 4, days: 6, pace: 'standard' }, joinCode: '', pin: '', needPin: false,
  introSeen: !!localStorage.getItem(LS.intro), introStep: 0, codex: { page: 'story' },
  net: 'pending', rooms: null, readOnly: false,
  data: null, v: 0, offset: 0, tab: 'mandi', drafts: {}, phaseKey: '', busy: false, polling: null, lastBanner: '', seenFeed: 0,
};
localStorage.setItem(LS.client, S.client);

// ---------- network ----------
let localMod = null;
let API = '/api/game';
try { API = new URL('api/game', location.origin + '/').href; } catch { /* sandboxed copy: practice only */ }
const here = () => location.origin + location.pathname.replace(/\/join\/[A-Za-z0-9]{4}$/, '/');
let dbStoreObj = null;
let p2pMod = null;
let queue = Promise.resolve();
async function api(op, body = {}) {
  if (S.local) {
    // Practice mode: the same rooms code runs in this browser with an in-memory store.
    localMod ||= await import('./core/rooms.js');
    try { return await localMod.handle({ op, client: S.client, practice: true, ...body }); } catch (e) { return { t: 'error', msg: e.message }; }
  }
  if (S.net === 'p2p') {
    // Public link: the host's phone runs the room; friends connect straight to it.
    p2pMod ||= await import('./core/p2p.js');
    if (op === 'rooms') return { t: 'rooms', open: [], active: 0, max: 0 };
    if (op === 'create') { const j = await p2pMod.hostCreate({ client: S.client, ...body }); if (j.t === 'state') localStorage.setItem('sm_p2p_host', j.room.code); return j; }
    const code = String(body.code || S.joinCode || '').toUpperCase();
    if (!p2pMod.isHosting(code) && localStorage.getItem('sm_p2p_host') === code) {
      try { await p2pMod.hostResume(code); } catch (e) { return { t: 'error', msg: e.message, soft: op === 'poll' }; }
    }
    if (p2pMod.isHosting(code)) return p2pMod.hostCall({ op, client: S.client, ...body });
    return p2pMod.guestCall(code, { op, client: S.client, ...body });
  }
  if (S.net === 'db') {
    // Hosted link: every player's browser runs the rooms code against the page's shared database.
    // One request at a time from this tab, so a poll never overwrites this tab's own move.
    localMod ||= await import('./core/rooms.js');
    const run = async () => {
      for (let tries = 0; ; tries++) {
      try { return await localMod.handle({ op, client: S.client, ...body }, dbStoreObj); } catch (e) {
        // Five phones hitting one room can queue up for a moment: wait a beat and go again before bothering the player.
        if (/busy/i.test(e?.message || '') && tries < 3) { await new Promise((r) => setTimeout(r, 250 + Math.random() * 500 * (tries + 1))); continue; }
        if (e && e.code === 'invalid_argument' && /create|join|act|start|bots/.test(op)) { S.readOnly = true; return { t: 'error', msg: 'This link is view-only for you. Ask whoever shared it to make you a Contributor.' }; }
        if (e && e.code === 'quota_exceeded') return { t: 'error', msg: 'The room board is full. Try again in a little while.' };
        return { t: 'error', msg: e?.message && !e.code ? e.message : 'The mandi lost its connection for a moment. Try again.' };
      }
      }
    };
    const p = queue.then(run, run); queue = p.catch(() => {}); return p;
  }
  const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, client: S.client, ...body }) });
  const j = await res.json().catch(() => ({ t: 'error', msg: 'The mandi server did not answer.' }));
  return j;
}
function seatBody() { return { code: S.saved?.code, token: S.saved?.token }; }

function onState(j) {
  if (!j) return;
  if (j.t === 'error' && j.soft) {
    // The host's phone blinked (screen locked, signal dropped). Keep trying quietly; say so once.
    S.softFails = (S.softFails || 0) + 1;
    if (S.softFails === 4) toast('Can’t reach the host right now. Their game has to stay open on their phone. Still trying…', true);
    return false;
  }
  if (j.t === 'error') { toast(j.msg, true); return false; }
  if (j.t === 'gone') { forget(); toast(j.msg || 'That room has closed.'); history.replaceState(null, '', here()); go('play'); return false; }
  if (j.t === 'closed') { forget(); toast('Room closed. The code is free for the next group.'); history.replaceState(null, '', here()); go('play'); return false; }
  if (j.t === 'kicked') { stopPoll(); toast(j.msg || 'This seat opened on another device.', true); S.data = null; go('home'); return false; }
  if (j.t === 'left') { forget(); go('home'); return false; }
  if (j.t === 'needPin') { S.needPin = true; render(); toast('This game has started. Enter the rejoin PIN shown at role reveal.'); return false; }
  if (j.t === 'same') { if (S.softFails >= 4) toast('Back with the host.'); S.softFails = 0; S.offset = j.now - Date.now(); if (S.data) S.data.room.deadline = j.deadline; return true; }
  if (j.t === 'state') {
    if (S.softFails >= 4) toast('Back with the host.');
    S.softFails = 0;
    S.offset = j.now - Date.now();
    if (j.you?.token) { S.saved = { code: j.room.code, token: j.you.token, nick: j.you.nick }; if (!S.local) localStorage.setItem(LS.seat, JSON.stringify(S.saved)); }
    const prev = S.data;
    S.data = j; S.v = j.v;
    const g = j.game;
    const key = g ? `${g.day}-${g.phase}` : j.room.state;
    if (key !== S.phaseKey) { S.animNext = true; toastEl.className = ''; S.guide = false; S.drafts = {}; S.phaseKey = key; if (g && prev?.game && g.phase !== 'reveal') banner(g); phaseSound(g, prev?.game); if (g && g.phase === 'reveal') setTimeout(() => { S.drafts.curtainOpen = true; const st = document.querySelector('[data-stage]'); if (st) st.classList.add('open'); }, 500); S.tab = 'mandi'; window.scrollTo({ top: 0 }); }
    S.screen = 'room';
    render();
    return true;
  }
  return false;
}

function startPoll() {
  stopPoll();
  const loop = async () => {
    if (!S.saved) return;
    try {
      const j = await api('poll', { ...seatBody(), v: S.v });
      onState(j);
    } catch { /* offline: try again */ }
    const lobby = S.data?.room?.state === 'lobby';
    const done = ['done', 'void'].includes(S.data?.room?.state);
    const slow = S.net === 'db' && !S.local ? 1.5 : 1;
    S.polling = setTimeout(loop, slow * (document.hidden ? 4000 : done ? 6000 : lobby ? 1800 : 1300));
  };
  S.polling = setTimeout(loop, 200);
}
function stopPoll() { clearTimeout(S.polling); S.polling = null; }
function forget() { if (!S.local) localStorage.removeItem(LS.seat); S.practice = false; S.local = false; S.saved = null; S.data = null; S.v = 0; stopPoll(); }

const ACT_SND = { bids: 'seal', upgrade: 'coin', godownPost: 'coin', asks: 'tap', wanted: 'seal', lot: 'tap', plan: 'coin', fee: 'seal', jaanch: 'flip', ready: 'tap', relabel: 'err' };
async function act(a) {
  const j = await api('act', { ...seatBody(), a });
  if (j.t === 'error' && /^Too late for that/.test(j.msg)) {
    // The phase ended while this screen was open (timer, or everyone else was ready). Not the player's mistake: catch them up.
    S.actErr = (S.actErr || 0) + 1; toast(j.msg.replace('Too late for that: the', 'The') + ' Here is where things stand.');
    onState(await api('poll', { ...seatBody(), v: 0 })); return false;
  }
  if (j.t === 'error') { S.actErr = (S.actErr || 0) + 1; toast(j.msg, true); play('err'); buzz(60); return false; }
  play(ACT_SND[a.type] || 'tap'); buzz(12);
  if (a.type !== 'ready' && S.drafts) S.drafts._dirty = false;
  onState(j); return true;
}

// ---------- UI plumbing ----------
let toastT;
function toast(msg, err = false) { toastEl.textContent = msg; toastEl.className = 'show' + (err ? ' err' : ''); clearTimeout(toastT); toastT = setTimeout(() => { toastEl.className = ''; }, 3200); }
function go(screen) { S.screen = screen; S.guide = false; render(); window.scrollTo({ top: 0 }); if (screen === 'play') watchRooms(); }

// Open-rooms board: refreshed while the Play screen is up.
let roomsT = null;
async function watchRooms() {
  clearTimeout(roomsT);
  if (S.screen !== 'play') return;
  if (S.net === 'db' || S.net === 'server') {
    const was = S.local; S.local = false;
    const j = await api('rooms').catch(() => null); S.local = was;
    if (j && j.t === 'rooms') { S.rooms = j; if (S.screen === 'play' && !S.guide) render(); }
  }
  roomsT = setTimeout(watchRooms, document.hidden ? 15000 : 6000);
}


function banner(g) {
  const p = PHASES.find((x) => x.id === g.phase);
  const names = { audit: ['Hisaab-kitaab', 'The Night of the Ledger'], report: ['Mandi Report', 'The season in the ledger'] };
  const [b, s] = p ? [p.name, `Din ${g.day} · ${p.en}`] : names[g.phase] || [];
  if (!b || S.lastBanner === g.day + g.phase) return;
  S.lastBanner = g.day + g.phase;
  const el = document.createElement('div');
  el.className = 'banner-sweep'; el.innerHTML = `<div class="ribbon"><b>${b}</b><span>${s}</span></div>`;
  document.body.appendChild(el); setTimeout(() => el.remove(), 1800);
  buzz(30);
}
function phaseSound(g, prev) {
  if (!g || !prev) return;
  if (g.phase === 'audit' && g.audit) {
    const n = Math.min(12, (g.audit.flips || []).length);
    for (let i = 0; i < n; i++) setTimeout(() => play('flip'), 1300 + i * 350);
    setTimeout(() => play(g.audit.ending || 'soft'), 1700 + n * 350);
    return;
  }
  play('bell');
  if (g.phase === 'khabar' && g.bird?.song === 'sing') setTimeout(() => play('chirp'), 900);
  if (g.phase === 'hisaab') setTimeout(() => play('coin'), 700);
}

function render() {
  const focus = document.activeElement;
  const fKey = focus?.dataset?.bind; const sel = focus && 'selectionStart' in focus ? [focus.selectionStart, focus.selectionEnd] : null;
  app.classList.toggle('wide', S.screen === 'room' && !!S.data?.game);
  app.classList.toggle('full', S.screen === 'home' || S.screen === 'play');
  app.classList.toggle('anim', !!S.animNext || S.screen !== 'room'); S.animNext = false;
  let html = '';
  if (S.screen === 'home') html = landingView({ saved: S.saved, soundBtn }) + (S.guide ? codex(S.codex) : '');
  else if (S.screen === 'play') html = hubView({ net: S.net, rooms: S.rooms, readOnly: S.readOnly, saved: S.saved, soundBtn }) + (S.guide ? codex(S.codex) : '');
  else if (S.screen === 'create') html = createView();
  else if (S.screen === 'join') html = joinView();
  else if (S.screen === 'room' && S.data) html = S.data.room.state === 'lobby' ? lobbyView() : gameView();
  else html = `<div class="loading">${bird(90, 'hum')}<div>Opening the mandi…</div></div>`;
  app.innerHTML = html;
  if (fKey) { const el = app.querySelector(`[data-bind="${CSS.escape(fKey)}"]`); if (el) { el.focus(); if (sel && el.type !== 'range' && el.type !== 'number') try { el.setSelectionRange(...sel); } catch {} } }
  tickTimer();
  if (S.screen === 'home') startStory(app); else stopStory();
}

// ---------- Title screen ----------
const soundBtn = (cls = 'icon-btn') => `<button class="${cls}" data-act="mute" aria-pressed="${!isMuted()}" aria-label="${isMuted() ? 'Turn sound on' : 'Turn sound off'}">${uiIcon(isMuted() ? 'sound-off' : 'sound-on', 26)}</button>`;
function avatarPicker(taken = []) {
  return `<div class="avatar-grid">${AVATARS.map((a) => `<button type="button" class="avatar-pick" data-act="pickAvatar" data-id="${a.id}" aria-pressed="${S.avatar === a.id}" ${taken.includes(a.id) && S.avatar !== a.id ? 'disabled' : ''}>${avatarSVG(a, 58, { k: 'pk' })}<span>${a.name}</span></button>`).join('')}</div>`;
}
function screenHead(title, sub) {
  return `<div class="screen-head"><button class="icon-btn" data-act="home" aria-label="Back">${backIcon()}</button><div><h2>${title}</h2>${sub ? `<div class="sub">${sub}</div>` : ''}</div></div>`;
}
function createView() {
  const c = S.create;
  const ch = (k, v, b, s) => `<button class="choice" data-act="setCreate" data-k="${k}" data-v="${v}" aria-pressed="${String(c[k]) === String(v)}"><b>${b}</b><span>${s}</span></button>`;
  return `<div class="screen fade-in">${screenHead(S.practice ? 'Practice at the mandi' : 'Open a new room', S.practice ? 'You and bots, right here on this device' : 'Friends join with a four-letter code')}
    <div class="screen-art"><img src="img/keyart-scene.webp" alt=""></div>
    <div class="card-sheet">${corners()}
    <div class="field"><label for="nick">Your name at the mandi</label><input id="nick" class="input" data-bind="nick" maxlength="16" value="${esc(S.nick)}" placeholder="Anu, Raju, Gulnaz…" autocomplete="nickname"></div>
    <div class="field"><span class="label">Your face in the bazaar</span>${avatarPicker()}</div>
    <div class="field"><span class="label">Players</span><div class="choices">${ch('size', 4, 4, 'one of each trade')}${ch('size', 5, 5, 'two Dukaandaars')}${ch('size', 6, 6, 'two Kisans too')}</div><div class="hint">Bots can take any empty seat from the lobby.</div></div>
    <div class="field"><span class="label">Season</span><div class="choices">${ch('days', 1, 'Ek din', 'about 10 min')}${ch('days', 3, 'Teen din', 'about 30 min')}${ch('days', 6, 'Poora', 'six days · 1 hr')}</div></div>
    <div class="field"><span class="label">Pace</span><div class="choices">${ch('pace', 'brisk', 'Tez', 'short timers')}${ch('pace', 'standard', 'Theek', 'standard')}${ch('pace', 'relaxed', 'Aaram', 'room to think')}</div></div>
    <button class="btn primary block xl" data-act="create" ${S.busy ? 'disabled' : ''}>${S.practice ? 'Start the practice' : 'Open the room'}</button></div></div>`;
}
function joinView() {
  return `<div class="screen fade-in">${screenHead(S.needPin ? 'Back to your stall' : 'Join a room', S.needPin ? 'The game has started without you' : 'Ask the host for the four-letter code')}
    <div class="card-sheet">${corners()}
    <div class="field"><label for="code">Room code</label><input id="code" class="input code-input" data-bind="joinCode" maxlength="4" value="${esc(S.joinCode)}" placeholder="K7QM" autocapitalize="characters" autocomplete="off" spellcheck="false"></div>
    <div class="field"><label for="nick">Your name at the mandi</label><input id="nick" class="input" data-bind="nick" maxlength="16" value="${esc(S.nick)}" placeholder="Anu, Raju, Gulnaz…"><div class="hint">Coming back on another phone? Use the same name, then your PIN.</div></div>
    ${S.needPin ? `<div class="field"><label for="pin">Rejoin PIN</label><input id="pin" class="input code-input" data-bind="pin" inputmode="numeric" maxlength="4" value="${esc(S.pin)}"><div class="hint">It was on your role card. Five wrong tries lock remote rejoin.</div></div>` : `<div class="field"><span class="label">Your face in the bazaar</span>${avatarPicker()}</div>`}
    <button class="btn primary block xl" data-act="join" ${S.busy ? 'disabled' : ''}>${S.needPin ? 'Rejoin my seat' : 'Take a seat'}</button></div></div>`;
}

// ---------- Lobby ----------
function lobbyView() {
  const { room, you } = S.data;
  setTimeout(() => { S.seenSeats = new Set(room.seats.map((x) => x.nick)); }, 0);
  const url = `${here()}?join=${room.code}`;
  const empty = room.size - room.seats.length;
  const startIn = room.startAt ? Math.max(0, Math.ceil((room.startAt - (Date.now() + S.offset)) / 1000)) : null;
  const taken = room.seats.filter((s) => s.i !== you.seat).map((s) => s.avatar);
  const wa = `https://wa.me/?text=${encodeURIComponent(`Chalo mandi! Join my Saunchiraiya Mandi room ${room.code}: ${url}`)}`;
  return `<div class="lobby fade-in"><div class="lobby-top"><div class="bar"><span class="kicker-l">Chai stall · Highway Darwaza</span><button class="btn small ghost" style="color:#fff1cf" data-act="leave">Leave</button></div>
      <div class="code-label">Room code</div>
      <div class="code-tile" aria-label="Room code ${room.code}">${room.code.split('').map((c) => `<span>${c}</span>`).join('')}</div>
      ${S.net === 'p2p' && !S.local && you.host ? '<p class="host-note">This room lives on your phone. Keep the game open until the season ends: if you close it, everyone waits for you.</p>' : ''}
      <div class="lobby-settings">${S.local ? '<span class="pill">Practice · this device only</span>' : ''}<span class="pill">${room.size} players</span><span class="pill">${room.days} day${room.days > 1 ? 's' : ''}</span><span class="pill">${{ brisk: 'Tez', standard: 'Theek', relaxed: 'Aaram' }[room.pace]} pace</span></div>
      ${S.local ? '' : `<div class="share-row"><a class="btn small gold" href="${wa}" target="_blank" rel="noopener">Send on WhatsApp</a><button class="btn small" data-act="copy" data-v="${esc(url)}">Copy invite link</button></div>`}</div>
    <div class="stall"><div class="panel">${corners()}<h3>Who’s at the stall</h3><p class="small muted" style="margin-top:0">Seats fill as friends join. When the host starts, trades are dealt at random and never re-dealt.</p>
      <div class="benches">${room.seats.map((s) => `<div class="bench ${S.seenSeats?.has(s.nick) ? '' : 'new'}">${avatarSVG(AVATARS.find((a) => a.id === s.avatar), 64)}<div class="nick">${esc(s.nick)}</div>${s.bot ? '<span class="bot-tag">bot</span>' : s.host ? '<span class="tag">host</span>' : s.i === you.seat ? '<span class="tag">you</span>' : '<span class="tag">&nbsp;</span>'}${s.away ? '<div class="tiny muted">stepped away</div>' : ''}${you.host && s.i !== you.seat && !startIn ? `<button class="x" data-act="kick" data-seat="${s.i}" aria-label="Remove ${esc(s.nick)}">${closeIcon()}</button>` : ''}</div>`).join('')}
        ${Array.from({ length: empty }, () => `<div class="bench empty"><div class="seat"><img src="img/ui/hourglass.webp" alt=""></div><div class="nick">Khaali</div><span class="tag">&nbsp;</span></div>`).join('')}</div>
      ${startIn != null ? `<div class="countdown">Dealing the trades in ${startIn}…</div>`
        : you.host ? (empty
          ? `<button class="btn primary block xl" disabled>Start the game</button><p class="cta-note">${empty} seat${empty > 1 ? 's' : ''} still empty. Wait for friends to join with the code, or seat bots.</p><div class="lobby-actions"><button class="btn blue" data-act="bots">Seat ${empty} bot${empty > 1 ? 's' : ''}</button><button class="btn gold" data-act="startFill" ${S.busy ? 'disabled' : ''}>Bots in, start now</button></div>`
          : `<button class="btn primary block xl" data-act="start" ${S.busy ? 'disabled' : ''}>Start the game</button><p class="cta-note">Every seat is taken. Trades are dealt at random the moment you start.</p>`)
        : `<p class="cta-note waiting">${empty ? `Waiting for ${empty} more. ` : 'Everyone is here. '}The host starts the game.</p>`}
      ${you.host && startIn == null ? `<button class="btn small ghost block lobby-close" data-act="closeRoom">${S.drafts.closeOk ? 'Tap again to close the room' : 'Close the room and free the code'}</button>` : ''}
    </div>
    <div class="panel">${corners()}<h3>Change your face</h3>${avatarPicker(taken)}</div></div></div>`;
}

// ---------- Game ----------
S.seenStamps = new Set();
function ctx() { const d = S.data; return { game: d.game, me: d.game.me, room: d.room, you: d.you, drafts: S.drafts, fresh: (id) => { const f = !S.seenStamps.has(id); S.seenStamps.add(id); return f; } }; }

function phaseIdx(ph) { return PHASES.findIndex((p) => p.id === ph); }
function gameView() {
  const c = ctx(); const { game, me, room } = c;
  const ph = game.phase;
  const p = PHASES.find((x) => x.id === ph);
  const myRank = (game.audit ? game.audit.after : game.board)?.find((r) => r.seat === me.seat);
  const a = AVATARS.find((x) => x.id === room.seats[me.seat].avatar);
  const title = p ? p.name : ph === 'reveal' ? 'Your trade' : ph === 'audit' ? 'Hisaab-kitaab' : 'Mandi Samachar';
  const sub = p ? `${p.en} · ${roleName(me.role, a)}` : ph === 'reveal' ? `Room ${room.code} · ${room.seats.length} players` : `${roleName(me.role, a)} · Room ${room.code}`;
  const top = `<header class="topbar"><div class="tb-row">
      <div class="tb-day" aria-label="Day ${game.day} of ${game.days}"><b>${game.day}</b><span>of ${game.days}</span></div>
      <div class="tb-phase"><div class="ph">${title}</div><div class="sub">${esc(sub)}</div></div>
      ${['report'].includes(ph) || room.state !== 'game' ? '<span></span>' : `<div class="timer" data-timer><svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="21" fill="rgba(0,0,0,.35)" stroke="rgba(247,211,106,.18)" stroke-width="4"/><circle data-ring cx="25" cy="25" r="21" fill="none" stroke="#f7d36a" stroke-width="4" stroke-linecap="round" stroke-dasharray="132" stroke-dashoffset="0"/></svg><span class="t" data-t>–</span></div>`}
      <div class="score-chip">${myRank ? `<b>${myRank.score.toFixed(1)}</b><span>rank ${myRank.rank} of ${room.seats.length}</span>` : emblem(me.role, 34)}</div></div>
      ${p ? `<div class="rail" aria-label="Phase ${phaseIdx(ph) + 1} of 6">${PHASES.map((x, i) => `<span class="rm ${i < phaseIdx(ph) ? 'done' : i === phaseIdx(ph) ? 'now' : ''}" title="${x.name}">${uiIcon(PHASE_ICON[x.id], 21)}</span>`).join('')}</div>` : ''}</header>`;
  let body = '';
  if (room.state === 'void') body = `<div class="content"><div class="panel">${corners()}<h3>The match was ended by a vote</h3><p>No result is recorded, and the room code is free again. Thank you for coming to the mandi.</p><button class="btn primary" data-act="leave">Back to the gate</button></div></div>`;
  else if (S.tab === 'mandi') body = phaseBody(c);
  else if (S.tab === 'board') body = `<div class="content fade-in">${boardTab(c)}</div>`;
  else if (S.tab === 'khabar') body = `<div class="content fade-in">${feedTab(c)}</div>`;
  else body = `<div class="content fade-in">${mineTab(c)}</div>`;
  const newFeed = game.feed.length > S.seenFeed && S.tab !== 'khabar';
  const tabs = ph === 'reveal' ? '' : `<nav class="tabs" role="tablist">${[['mandi', 'Mandi', 'lantern'], ['board', 'Board', 'scale'], ['khabar', 'Khabar', 'megaphone'], ['mine', 'Mera', 'ledger']].map(([k, l, ic]) => `<button class="tab" role="tab" data-act="tab" data-v="${k}" aria-selected="${S.tab === k}"><img class="ti" src="img/ui/${ic}.webp" alt="" width="28" height="28">${l}${k === 'khabar' && newFeed ? '<span class="dot"></span>' : ''}</button>`).join('')}</nav>`;
  return `<div class="game">${top}${body}${tabs}</div>${S.guide && ph !== 'reveal' ? codex(S.codex, c) : ''}`;
}

function phaseBody(c) {
  const ph = c.game.phase;
  if (ph === 'reveal') return V.revealView(c);
  if (ph === 'audit') return `<div class="content">${V.auditView(c)}</div>`;
  const inner = { khabar: V.khabarView, taiyaari: V.taiyaariView, boli: V.boliView, bazaar: V.bazaarView, kaamkaaj: V.kaamkaajView, hisaab: V.hisaabView, report: V.reportView }[ph];
  const side = ph !== 'report' ? `<div class="side">${sidePanel(c)}</div>` : '';
  const coach = ph !== 'report' ? coachStrip(c) : '';
  return `<div class="content"><div class="game-grid"><div>${coach}${inner ? inner(c) : ''}</div>${window.innerWidth >= 1000 ? side : ''}</div></div>`;
}
function sidePanel(c) { return `<div class="panel">${corners()}<h3>The board</h3>${roadMap(c)}</div><div class="panel">${corners()}<h3>Leaderboard</h3>${V.leaderboard(c)}</div><div class="panel">${corners()}<h3>Khabar</h3>${feedList(c, 10)}</div>`; }

// The painted board, with every trader's token standing on their road.
function roadMap(c) {
  const { game } = c;
  const count = {};
  const tokens = game.roads.map((r) => {
    const path = BOARD_PATH[r.role]; const pt = path[Math.min(r.pos, path.length - 1)];
    const k = r.role + r.pos; const n = count[k] = (count[k] || 0) + 1;
    const dx = (n - 1) * 3.2;
    const av = AVATARS.find((x) => x.id === c.room.seats[r.seat]?.avatar);
    return `<span class="token ${r.seat === c.me.seat ? 'me' : ''}" style="left:${pt[0] + dx}%;top:${pt[1]}%;--tc:${ROLE_COL[r.role]}" title="${esc(c.room.seats[r.seat]?.nick)}">${avatarSVG(av, r.seat === c.me.seat ? 36 : 30, { ring: ROLE_COL[r.role] })}</span>`;
  }).join('');
  const legend = ['K', 'D', 'G', 'M'].filter((r) => game.roads.some((x) => x.role === r)).map((r) => `<span><i style="background:${ROLE_COL[r]}"></i>${ROLE_INFO[r].road}<em>${game.roads.filter((x) => x.role === r).map((x) => x.pos).join(' · ')}/5</em></span>`).join('');
  return `<div class="road-map"><img src="img/board.webp" alt="The mandi board" loading="lazy">${tokens}</div><div class="road-legend">${legend}</div>`;
}

function boardTab(c) {
  const { game } = c;
  const jl = game.jaanch.slice().reverse();
  const mood = game.bird?.song === 'silent' ? 'silent' : 'hum';
  const f = game.bird?.feathers ?? 12;
  return `<div class="panel">${corners()}<div class="kicker">Live · everyone can see this</div><h3>Roads across the mandi</h3>${roadMap(c)}</div>
    <div class="panel">${corners()}<h3>Leaderboard</h3>${V.leaderboard(c)}</div>
    <div class="panel dark">${corners()}<h3>Saunchiraiya’s feathers</h3><div class="row" style="flex-wrap:nowrap;gap:.8rem">${bird(64, mood)}<div><b class="price-big">${f} of 12</b> feathers glow<div class="feathers" style="justify-content:flex-start;max-width:none;margin:.3rem 0">${Array.from({ length: 12 }, (_, i) => `<i class="${i < f ? '' : 'off'}"></i>`).join('')}</div><div class="tiny muted">Each feather is a share of inspected goods found honest.</div></div></div></div>
    <div class="panel">${corners()}<h3>Jaanch record</h3>${jl.length ? jl.map((j) => `<div class="row small" style="padding:.35rem 0;border-bottom:1px dashed rgba(138,90,20,.35);flex-wrap:nowrap"><span class="stamp inline ${j.caught ? 'caught' : 'ok'}" style="font-size:.7rem">${j.caught ? 'Caught' : 'Honest'}</span><span>Din ${j.day} · ${esc(c.room.seats[j.seat]?.nick || 'NPC farmers')} · ${cname(j.comm)} ${j.where === 'lot' ? 'lot' : 'shelf'}${j.units === 0 ? ' (none held)' : ''}</span></div>`).join('') : '<div class="empty-note">No inspections yet.</div>'}</div>
    <div class="panel">${corners()}<h3>Lots today</h3>${game.lots.map((l) => `<div class="row small" style="padding:.25rem 0;flex-wrap:nowrap">${produce(l.comm, 26)} <span>${l.qty} ${cname(l.comm)} ${grade(l.decl)} · ${l.npc ? 'NPC farmers' : esc(c.room.seats[l.seller].nick)}${l.sold != null ? ` · sold ${l.sold}` : ''}</span></div>`).join('') || '<div class="empty-note">No lots.</div>'}</div>
    <div class="panel">${corners()}<h3>Settings</h3><div class="row between" style="flex-wrap:nowrap"><span>Mandi sounds and haptics</span><button class="snd" data-act="mute" aria-pressed="${!isMuted()}">${uiIcon(isMuted() ? 'sound-off' : 'sound-on', 24)}${isMuted() ? 'Off' : 'On'}</button></div>
      <div class="row" style="margin-top:.7rem"><button class="btn small ghost" data-act="guide">Open the guide</button>${c.room.state === 'game' ? `<button class="btn small ghost" data-act="leave">Step away</button>` : ''}</div></div>
    ${c.room.state === 'game' ? `<div class="panel">${corners()}<h3>End the match early</h3><p class="small muted">Needs more than half of the human players. An ended match records no result.</p><button class="btn small ${c.you.voted ? 'gold' : 'ghost'}" data-act="endVote">${c.you.voted ? 'Withdraw my vote' : 'Vote to end'} · ${c.room.endVotes}</button>${c.you.host && !S.local ? `<p class="small muted" style="margin:.8rem 0 .4rem">As host you can also end it for everyone. The room code is freed for the next group straight away.</p><button class="btn small primary" data-act="closeRoom">${S.drafts.closeOk ? 'Tap again to end for everyone' : 'End the game for everyone'}</button>` : ''}</div>` : ''}`;
}
function feedList(c, n = 80) {
  return `<ul class="feed">${c.game.feed.slice(-n).reverse().map((f) => `<li><span class="d">D${f.day}</span><span class="${f.kind}">${esc(f.text)}</span></li>`).join('')}</ul>`;
}
function feedTab(c) { S.seenFeed = c.game.feed.length; return `<div class="panel">${corners()}<div class="kicker">The loudspeaker and the WhatsApp group</div><h3>${uiIcon('megaphone', 30)} Khabar</h3>${feedList(c)}</div>`; }

function mineTab(c) {
  const { me, game } = c;
  const a = AVATARS.find((x) => x.id === c.room.seats[me.seat].avatar);
  let inv = '';
  if (me.role === 'D') inv = `<table class="inv"><thead><tr><th>Goods</th><th>Qty</th><th>Grade</th><th>Paid</th><th>Fresh</th></tr></thead><tbody>${me.stock.map((b) => `<tr><td>${produce(b.comm, 20)} ${cname(b.comm)}</td><td>${b.qty}</td><td>${grade(b.decl)}</td><td>${rs(b.paid)}</td><td>${b.shelf - (game.day - b.arr)}d</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Empty shelves.</td></tr>'}</tbody></table><p class="tiny muted">Storage ${sum(me.stock, (b) => b.qty)}/${me.storage}${me.cold ? ` · ${me.cold} cold units` : ''} · transport ${rs(me.transport)}/unit</p>`;
  if (me.role === 'K') inv = `<p class="small">Portfolio: ${me.portfolio.map((c2) => `${produce(c2, 20)} ${cname(c2)}`).join(' · ')}</p><p class="small">Capacity ${me.capacity}/day · yard ${me.yard.reduce((s, b) => s + b.qty, 0)}/${me.yardCap} · transport ${rs(me.transport)}/unit</p><p class="small">Grown ${me.stats.produced} · sold ${me.stats.sold}</p>`;
  if (me.role === 'G') inv = `<table class="inv"><thead><tr><th>Due</th><th>Goods</th><th>Need</th><th>On time</th><th>Late</th></tr></thead><tbody>${me.basket.lines.map((l) => `<tr><td>D${l.due}</td><td>${cname(l.comm)} ${grade(l.min)}</td><td>${l.qty}</td><td>${l.ontime}</td><td>${l.late}</td></tr>`).join('')}</tbody></table><p class="tiny muted">Buying limit ${me.limit}/day · spent ${rs(me.stats.spent)}</p>`;
  if (me.role === 'M') inv = `<p class="small">Godown ${me.godown.stock.reduce((s, b) => s + b.qty, 0)}/${me.godown.cap} · fees earned ${rs(me.stats.fees)} · jaanch ${me.jaanchPerDay}/day</p>${me.godown.stock.map((b) => `<div class="small">${produce(b.comm, 18)} ${b.qty} ${cname(b.comm)} ${grade(b.decl)} at ${rs(b.paid)}${b.ready ? '' : ' (arrives tonight)'}</div>`).join('')}`;
  return `<div class="panel">${corners()}<div class="row">${avatarSVG(a, 56, { ring: ROLE_COL[me.role], k: 'mine' })}<div><div class="display" style="font-size:1.3rem">${esc(c.room.seats[me.seat].nick)}</div><div class="small muted">${roleName(me.role, a)} · ${ROLE_INFO[me.role].road}</div></div></div>
      <div class="row between" style="margin-top:.6rem"><span>${me.role === 'G' ? 'Purse' : me.role === 'M' ? 'Fund' : 'Cash'}</span><span class="cash num">${rs(me.cash)}</span></div>${me.cash < 0 ? '<div class="err-note">Cash is negative: bids, production and upgrades are blocked until it recovers.</div>' : ''}
      <div class="tiny muted">Rejoin PIN <b>${c.you.pin}</b> · Room ${c.room.code}</div></div>
    <div class="panel">${corners()}<h3>Score ${me.kpis.score.toFixed(1)}</h3>${kpiBars(me.kpis)}</div>
    <div class="panel">${corners()}<h3>Holdings</h3>${inv}</div>
    <div class="panel ledger"><h3>Bahi: your outcomes</h3>${me.reports.slice().reverse().slice(0, 30).map((r) => `<div class="report-line ${r.tone}"><b>D${r.day}</b> ${esc(r.text)}</div>`).join('') || '<div class="report-line n">Nothing yet.</div>'}</div>`;
}

// ---------- Timer ----------
function tickTimer() {
  const el = document.querySelector('[data-timer]');
  if (el && S.data?.room) {
    const { deadline, phaseStart } = S.data.room;
    const now = Date.now() + S.offset;
    const left = Math.max(0, Math.ceil((deadline - now) / 1000));
    const total = Math.max(1, (deadline - (phaseStart || deadline - 60000)) / 1000);
    el.querySelector('[data-t]').textContent = left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : String(left);
    el.querySelector('[data-ring]').setAttribute('stroke-dashoffset', String(132 * (1 - left / total)));
    el.classList.toggle('low', left <= 10);
    if (left <= 3 && left > 0 && left !== S.lastTick && S.data.room.state === 'game') { S.lastTick = left; play('tick'); }
  }
  const cd = document.querySelector('.countdown');
  if (cd && S.data?.room?.startAt) cd.textContent = `Roles are dealt in ${Math.max(0, Math.ceil((S.data.room.startAt - (Date.now() + S.offset)) / 1000))}…`;
}
setInterval(tickTimer, 500);

// ---------- Drafts ----------
function setPath(obj, path, val) {
  const ks = path.split('.'); let o = obj;
  for (let i = 0; i < ks.length - 1; i++) { o = o[ks[i]] ??= {}; }
  o[ks.at(-1)] = val;
}
function getPath(obj, path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj); }
const TOP = ['nick', 'joinCode', 'pin'];

app.addEventListener('input', (e) => {
  const b = e.target.dataset.bind; if (!b) return;
  let v = e.target.value;
  if (TOP.includes(b)) {
    if (b === 'joinCode') { v = v.toUpperCase().replace(/[^A-Z0-9]/g, ''); e.target.value = v; }
    S[b] = v; if (b === 'nick') localStorage.setItem(LS.nick, v); return;
  }
  const num = e.target.type === 'range' || e.target.type === 'number';
  setPath(S.drafts, b, num ? +v : v); S.drafts._dirty = true;
  if (e.target.type === 'range') {
    const show = app.querySelector(`[data-show="${CSS.escape(b)}"]`); if (show) show.textContent = rs(+v);
    const sh = app.querySelector(`[data-share="${CSS.escape(b)}"]`); if (sh) sh.textContent = Math.round(+v / +sh.dataset.ref * 100) + '% of bhaav';
  }
});
app.addEventListener('change', (e) => { const b = e.target.dataset.bind; if (b && !TOP.includes(b)) render(); });

app.addEventListener('click', async (e) => {
  const st = e.target.closest('[data-step]');
  if (st) { const b = st.dataset.step; const cur = +(getPath(S.drafts, b) || 0); setPath(S.drafts, b, clamp(cur + +st.dataset.d, +st.dataset.min, +st.dataset.max)); S.drafts._dirty = true; render(); return; }
  const sg = e.target.closest('[data-seg]');
  if (sg) { const raw = sg.dataset.v; setPath(S.drafts, sg.dataset.seg, isNaN(+raw) || raw === '' ? raw : +raw); S.drafts._dirty = true; render(); return; }
  const t = e.target.closest('[data-act]'); if (!t) return;
  const a = t.dataset.act;
  // Moves that send several actions (all lots, all bids) finish before the next move starts,
  // so a quick "I'm ready" can never slip in between and end the phase halfway through a save.
  if (MOVES.has(a)) return serial(() => onAct(t, a));
  return onAct(t, a);
});
const MOVES = new Set(['ready', 'saveLots', 'savePlan', 'saveOffers', 'saveFee', 'jaanchLot', 'jaanchStock', 'saveGodown', 'saveWanted', 'saveBids', 'saveAsks', 'relabel', 'tile', 'buy', 'endVote', 'start', 'startFill', 'closeRoom', 'bots', 'kick', 'leave']);
let moveChain = Promise.resolve();
function serial(fn) { const p = moveChain.then(fn, fn); moveChain = p.catch(() => {}); return p; }
async function onAct(t, a) {
  const d = S.drafts;
  try {
    switch (a) {
      case 'home': forget(); S.needPin = false; go(S.screen === 'play' ? 'home' : 'play'); break;
      case 'goPlay': play('bell'); go('play'); break;
      case 'lpCard': case 'lpBird': case 'lpJaanch': case 'lpPhase': { const snd = storyAct(a, t); if (snd) play(snd); break; }
      case 'goCreate': S.practice = false; go('create'); break;
      case 'joinOpen': S.joinCode = String(t.dataset.v || '').toUpperCase().slice(0, 4); S.needPin = false; go('join'); break;
      case 'start': case 'startFill': { S.busy = true; render(); const j = await api('start', { ...seatBody(), fill: a === 'startFill' }); S.busy = false; if (!onState(j)) render(); else play('bell'); break; }
      case 'closeRoom': {
        if (!S.drafts.closeOk) { S.drafts.closeOk = true; toast('Tap again to end the game for everyone and free the code.', true); render(); setTimeout(() => { S.drafts.closeOk = false; }, 4000); break; }
        onState(await api('close', seatBody())); break;
      }
      case 'goPractice': S.practice = true; go('create'); break;
      case 'goJoin': S.needPin = false; go('join'); break;
      case 'pickAvatar': S.avatar = t.dataset.id; localStorage.setItem(LS.avatar, S.avatar); if (S.screen === 'room') await api('avatar', { ...seatBody(), avatar: S.avatar }).then(onState); else render(); break;
      case 'setCreate': S.create[t.dataset.k] = isNaN(+t.dataset.v) ? t.dataset.v : +t.dataset.v; render(); break;
      case 'create': {
        if (!S.nick.trim()) return toast('Pick a name first.', true);
        S.busy = true; render();
        S.local = !!S.practice;
        const j = await api('create', { nick: S.nick, avatar: S.avatar, ...S.create }); S.busy = false;
        if (onState(j)) {
          if (S.local) { onState(await api('start', { ...seatBody(), fill: true })); } else history.replaceState(null, '', '?join=' + j.room.code);
          startPoll();
        } else render();
        break;
      }
      case 'join': {
        if (S.joinCode.length !== 4) return toast('Room codes have 4 characters.', true);
        if (!S.nick.trim()) return toast('Pick a name first.', true);
        S.busy = true; render();
        const j = await api('join', { code: S.joinCode, nick: S.nick, avatar: S.avatar, pin: S.needPin ? S.pin : undefined }); S.busy = false;
        if (onState(j)) { S.needPin = false; history.replaceState(null, '', '?join=' + j.room.code); startPoll(); } else render();
        break;
      }
      case 'rejoin': { const j = await api('resume', seatBody()); if (onState(j)) startPoll(); break; }
      case 'leave': { const was = S.saved?.code; await api('leave', seatBody()); if (p2pMod && p2pMod.isHosting(was) && ['lobby', 'done', 'void'].includes(S.data?.room?.state)) { setTimeout(() => p2pMod.stopHosting(true), 20000); localStorage.removeItem('sm_p2p_host'); } forget(); history.replaceState(null, '', here()); go('play'); break; }
      case 'copy': navigator.clipboard?.writeText(t.dataset.v).then(() => toast('Link copied.')).catch(() => toast(t.dataset.v)); break;
      case 'bots': onState(await api('bots', seatBody())); break;
      case 'kick': onState(await api('kick', { ...seatBody(), seat: +t.dataset.seat })); break;
      case 'tab': S.tab = t.dataset.v; render(); window.scrollTo({ top: 0 }); break;
      case 'mute': setMuted(!isMuted()); if (!isMuted()) play('bell'); render(); break;
      case 'guide': S.guide = true; S.codex = { page: 'trade' }; render(); break;
      case 'codex': S.guide = true; S.codex = { page: 'story' }; render(); break;
      case 'codexPage': S.codex = { page: t.dataset.v }; render(); app.querySelector('[data-codex-page]')?.scrollTo({ top: 0 }); play('tap'); break;
      case 'closeGuide': S.guide = false; render(); break;
      case 'ready': {
        // Ready means "this is my move": anything changed but not yet saved is saved first, so nobody loses a plan to a forgotten button.
        if (t.dataset.v === '1' && d._dirty) {
          const blocked = [...app.querySelectorAll('.content [data-act^=save][disabled]')];
          if (blocked.length && !(S.readyAnyway > Date.now())) { S.readyAnyway = Date.now() + 8000; toast(`“${blocked[0].textContent.trim()}” can’t be saved yet. ${blocked[0].dataset.why || 'Check the totals in red.'} Tap ready again to go on without it.`, true); play('err'); break; }
          const errs = S.actErr || 0;
          S.readyAnyway = 0;
          for (const b of [...app.querySelectorAll('.content [data-act^=save]:not([disabled])')]) await onAct(b, b.dataset.act);
          if ((S.actErr || 0) > errs) break;
          S.drafts._dirty = false;
        }
        await act({ type: 'ready', value: t.dataset.v === '1' }); break;
      }
      case 'endVote': onState(await api('endVote', seatBody())); break;
      // Kisan
      case 'saveLots': {
        const lots = S.data.game.lots.filter((l) => l.seller === S.data.game.me.seat);
        let ok = true;
        for (const l of lots) { const x = d.lots?.[l.id]; if (!x) continue; ok = (await act({ type: 'lot', lotId: l.id, decl: x.decl, reserve: x.reserve })) && ok; }
        if (ok) toast('Declarations locked. Reserves stay hidden.');
        break;
      }
      case 'savePlan': {
        const plan = Object.entries(d.plan || {}).map(([comm, x]) => ({ comm, qty: x.qty, grade: x.grade })).filter((x) => x.qty > 0);
        if (await act({ type: 'plan', plan })) toast(plan.length ? 'Production committed and paid.' : 'Nothing will be grown tomorrow.');
        break;
      }
      case 'saveOffers': {
        for (const [comm, qty] of Object.entries(d.offers || {})) await act({ type: 'godownOffer', comm, qty });
        toast('Offers sent. The godown fills them at the close.');
        break;
      }
      // Maalik
      case 'saveFee': if (await act({ type: 'fee', level: d.fee })) toast('Tomorrow’s fee is set.'); break;
      case 'jaanchLot': await act({ type: 'jaanch', lotId: t.dataset.id }); break;
      case 'jaanchStock': await act({ type: 'jaanch', seat: +d.jSeat, comm: d.jComm }); break;
      case 'saveGodown': {
        for (const [comm, x] of Object.entries(d.gpost || {})) if (x.qty > 0 || S.data.game.godownPost[comm]) await act({ type: 'godownPost', comm, price: x.price, qty: x.qty });
        toast('Godown prices posted for every Kisan to see.');
        break;
      }
      // Grahak
      case 'addLine': {
        d.wanted ||= [];
        const c = t.dataset.c; const ex = d.wanted.find((l) => l.comm === c && l.min === t.dataset.m);
        const room = S.data.game.me.limit - d.wanted.reduce((n, l) => n + l.qty, 0);
        if (room <= 0) { toast(`Your list already holds today’s limit of ${S.data.game.me.limit} units. Trim a line first.`, true); break; }
        const q = Math.min(+t.dataset.q, room);
        const ex2 = ex || d.wanted.find((l) => l.comm === c);
        if (ex2) ex2.qty += q; else d.wanted.push({ comm: c, qty: q, min: t.dataset.m, max: 0 });
        if (q < +t.dataset.q) toast(`Added ${q}: that fills today’s limit of ${S.data.game.me.limit} units.`);
        d._dirty = true; render(); break;
      }
      case 'dropLine': d.wanted.splice(+t.dataset.i, 1); d._dirty = true; render(); break;
      case 'saveWanted': if (await act({ type: 'wanted', lines: d.wanted || [] })) toast('Wanted list pinned. Your maximums stay hidden.'); break;
      // Dukaandaar and godown asks
      case 'saveBids': {
        const bids = Object.entries(d.bids || {}).map(([lotId, x]) => ({ lotId, qty: x.qty, price: x.price })).filter((b) => b.qty > 0);
        if (await act({ type: 'bids', bids })) toast(bids.length ? 'Sealed with red lac.' : 'No bids this Boli.');
        break;
      }
      case 'saveAsks': {
        const asks = Object.entries(d.asks || {}).map(([lineId, x]) => ({ lineId, qty: x.qty, price: x.price })).filter((x) => x.qty > 0);
        if (await act({ type: 'asks', asks })) toast('Asks pinned to the board.');
        break;
      }
      case 'relabel': if (confirmRelabel()) await act({ type: 'relabel', batchId: t.dataset.id }); break;
      // Roads
      case 'tile': d.tile = t.dataset.id; render(); break;
      case 'buy': if (await act({ type: 'upgrade', branch: t.dataset.b || undefined })) toast('Built. The whole mandi can see your road.'); d.tile = null; break;
      case 'share': {
        const g = S.data.game; const champ = S.data.room.seats[g.audit.champion].nick;
        const text = `Mandi Samachar: ${champ} wins the season at Saunchiraiya Mandi with ${g.audit.after[0].score.toFixed(1)}. The golden bird ${g.audit.ending === 'sings' ? 'sang over the whole mandi' : g.audit.ending === 'soft' ? 'sang once, softly' : 'flew away over the dunes'}.`;
        if (navigator.share) navigator.share({ title: 'Mandi Samachar', text, url: location.origin }).catch(() => {}); else { navigator.clipboard?.writeText(text + ' ' + location.origin); toast('Copied to share.'); }
        break;
      }
    }
  } catch (err) { console.error(err); toast('That didn’t go through. Try again.', true); S.busy = false; }
}
function confirmRelabel() {
  if (S.drafts.relabelOk) return true;
  S.drafts.relabelOk = true;
  toast('Tap again to declare it one grade higher. It is a violation if caught.', true);
  return false;
}

// ---------- Boot ----------
(async function boot() {
  const m = location.pathname.match(/\/join\/([A-Za-z0-9]{4})$/) || location.search.match(/[?&]join=([A-Za-z0-9]{4})/);
  if (m) S.joinCode = m[1].toUpperCase();
  go(m ? 'play' : 'home');
  // 1) A room server next to the page (Vercel, or the local dev server)?
  const onLink = !!(window.claude && typeof window.claude.use === 'function');
  if (!onLink) try { const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'peek', code: 'ZZZZ' }) }); const j = await r.json(); if (j && j.t && j.t !== 'nostore') S.net = 'server'; } catch { /* no server */ }
  // 2) Otherwise the hosted game link, whose shared database holds the rooms.
  if (S.net !== 'server') {
    const getUse = () => (window.claude && typeof window.claude.use === 'function' ? window.claude.use.bind(window.claude) : null);
    let use = getUse();
    for (let i = 0; i < 10 && !use && location.protocol !== 'file:' && !/^(localhost|127\.)/.test(location.hostname); i++) { await new Promise((r) => setTimeout(r, 250)); use = getUse(); }
    let db = null;
    if (use) { try { db = await Promise.race([use('db'), new Promise((r) => setTimeout(() => r(null), 25000))]); } catch { db = null; } }
    if (db) {
      const { dbStore } = await import('./core/dbstore.js');
      dbStoreObj = dbStore(db); S.net = 'db';
      try { const u = await use('user'); const w = u && typeof u.can === 'function' ? await u.can('data.write') : null; if (w === false) S.readOnly = true; } catch { /* unknown: let writes decide */ }
    } else S.net = window.RTCPeerConnection && window.isSecureContext ? 'p2p' : 'none';
  }
  S.offline = S.net === 'none';
  if (S.saved) {
    const j = await api('resume', seatBody()).catch(() => null);
    if (j && j.t === 'state' && (!m || m[1].toUpperCase() === j.room.code)) { onState(j); startPoll(); return; }
    if (!j || j.t !== 'state') forget();
  }
  if (m && S.net !== 'none') { go('join'); return; }
  if (S.screen === 'play') watchRooms(); else render();
})();
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.guide) { S.guide = false; render(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.saved && S.polling) { clearTimeout(S.polling); startPoll(); } });
window.addEventListener('resize', () => { if (S.screen === 'room') render(); });

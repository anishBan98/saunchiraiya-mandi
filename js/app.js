// Saunchiraiya Mandi client: screens, polling, drafts and actions.
import { AVATARS, ROLE_INFO, PHASES, COMMS, GRADES } from './data.js';
import { esc, rs, cname, sum, clamp, grade, corners, kpiBars, roleName } from './ui.js';
import { avatarSVG, emblem, produce, bird, skyline, lantern, ROLE_COL } from './art.js';
import * as V from './phases.js';
import { play, buzz, isMuted, setMuted } from './sfx.js';
import { primer, coachStrip, guideSheet } from './guide.js';

const app = document.getElementById('app');
const toastEl = document.getElementById('toast');
const LS = { client: 'sm_client', seat: 'sm_seat', nick: 'sm_nick', avatar: 'sm_avatar' };
const S = {
  screen: 'home', client: localStorage.getItem(LS.client) || (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)),
  saved: JSON.parse(localStorage.getItem(LS.seat) || 'null'),
  nick: localStorage.getItem(LS.nick) || '', avatar: localStorage.getItem(LS.avatar) || AVATARS[Math.floor(Math.random() * 8)].id,
  create: { size: 4, days: 6, pace: 'standard' }, joinCode: '', pin: '', needPin: false,
  data: null, v: 0, offset: 0, tab: 'mandi', drafts: {}, phaseKey: '', busy: false, polling: null, lastBanner: '', seenFeed: 0,
};
localStorage.setItem(LS.client, S.client);

// ---------- network ----------
let localMod = null;
let API = '/api/game';
try { API = new URL('api/game', location.origin + '/').href; } catch { /* sandboxed copy: practice only */ }
const here = () => location.origin + location.pathname.replace(/\/join\/[A-Za-z0-9]{4}$/, '/');
async function api(op, body = {}) {
  if (S.local) {
    // Practice mode: the same rooms code runs in this browser with an in-memory store.
    localMod ||= await import('./core/rooms.js');
    try { return await localMod.handle({ op, client: S.client, ...body }); } catch (e) { return { t: 'error', msg: e.message }; }
  }
  const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, client: S.client, ...body }) });
  const j = await res.json().catch(() => ({ t: 'error', msg: 'The mandi server did not answer.' }));
  return j;
}
function seatBody() { return { code: S.saved?.code, token: S.saved?.token }; }

function onState(j) {
  if (!j) return;
  if (j.t === 'error') { toast(j.msg, true); return false; }
  if (j.t === 'gone') { forget(); toast('That room has closed.'); go('home'); return false; }
  if (j.t === 'kicked') { stopPoll(); toast(j.msg || 'This seat opened on another device.', true); S.data = null; go('home'); return false; }
  if (j.t === 'left') { forget(); go('home'); return false; }
  if (j.t === 'needPin') { S.needPin = true; render(); toast('This game has started. Enter the rejoin PIN shown at role reveal.'); return false; }
  if (j.t === 'same') { S.offset = j.now - Date.now(); if (S.data) S.data.room.deadline = j.deadline; return true; }
  if (j.t === 'state') {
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
    S.polling = setTimeout(loop, document.hidden ? 4000 : done ? 6000 : lobby ? 1800 : 1300);
  };
  S.polling = setTimeout(loop, 200);
}
function stopPoll() { clearTimeout(S.polling); S.polling = null; }
function forget() { if (!S.local) localStorage.removeItem(LS.seat); S.local = false; S.saved = null; S.data = null; S.v = 0; stopPoll(); }

const ACT_SND = { bids: 'seal', upgrade: 'coin', godownPost: 'coin', asks: 'tap', wanted: 'seal', lot: 'tap', plan: 'coin', fee: 'seal', jaanch: 'flip', ready: 'tap', relabel: 'err' };
async function act(a) {
  const j = await api('act', { ...seatBody(), a });
  if (j.t === 'error') { toast(j.msg, true); play('err'); buzz(60); return false; }
  play(ACT_SND[a.type] || 'tap'); buzz(12);
  onState(j); return true;
}

// ---------- UI plumbing ----------
let toastT;
function toast(msg, err = false) { toastEl.textContent = msg; toastEl.className = 'show' + (err ? ' err' : ''); clearTimeout(toastT); toastT = setTimeout(() => { toastEl.className = ''; }, 3200); }
function go(screen) { S.screen = screen; render(); window.scrollTo({ top: 0 }); }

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
  app.classList.toggle('anim', !!S.animNext || S.screen !== 'room'); S.animNext = false;
  let html = '';
  if (S.screen === 'home') html = homeView();
  else if (S.screen === 'create') html = createView();
  else if (S.screen === 'join') html = joinView();
  else if (S.screen === 'room' && S.data) html = S.data.room.state === 'lobby' ? lobbyView() : gameView();
  else html = `<div class="loading">${bird(90, 'hum')}<div>Opening the mandi…</div></div>`;
  app.innerHTML = html;
  if (fKey) { const el = app.querySelector(`[data-bind="${CSS.escape(fKey)}"]`); if (el) { el.focus(); if (sel && el.type !== 'range' && el.type !== 'number') try { el.setSelectionRange(...sel); } catch {} } }
  tickTimer();
}

// ---------- Home ----------
function wordmark() {
  return `<div class="wordmark"><div class="w1">Saunch<span class="i">ı${bird(40, 'sing')}</span>raiya</div><div class="w2">MANDI</div><div class="tag">Buy wisely. Trade sharp. Keep the scales true.</div></div>`;
}
function homeView() {
  const sv = S.saved;
  return `<div class="home"><div class="keyart"><div class="stars"></div><div class="bird-fly">${bird(110, 'sing')}</div>${skyline('', false)}${wordmark()}</div>
    <div class="home-body">
      ${sv ? `<div class="rejoin-banner"><span>Your game <b>${esc(sv.code)}</b> is running.</span><button class="btn small primary" data-act="rejoin">Rejoin</button></div>` : ''}
      <p class="lede">Six market days in a mandi town where the desert road from Rajasthan meets the Ganga plains of Awadh. The golden sparrow on the clock tower has stopped singing. Bring her back.</p>
      ${S.offline ? `<button class="btn primary block" data-act="goPractice">Play against bots</button><p class="small muted" style="margin:0">This copy of the game runs in your browser only. Online rooms with friends open once the game is deployed with its room server.</p>` : `<button class="btn primary block" data-act="goCreate">Create a room</button>
      <button class="btn block" data-act="goJoin">Join with a code</button>
      <button class="btn block blue" data-act="goPractice">Practise against bots</button>`}
      ${primer()}
      <div class="home-foot"><span>4 to 6 players · about 60 minutes · nothing to install</span><button class="snd" data-act="mute" aria-pressed="${!isMuted()}">${isMuted() ? 'Sound off' : 'Sound on'}</button></div>
    </div></div>`;
}

function avatarPicker(taken = []) {
  return `<div class="avatar-grid">${AVATARS.map((a) => `<button type="button" class="avatar-pick" data-act="pickAvatar" data-id="${a.id}" aria-pressed="${S.avatar === a.id}" ${taken.includes(a.id) && S.avatar !== a.id ? 'disabled' : ''}>${avatarSVG(a, 58, { k: 'pk' })}<span>${a.name}</span></button>`).join('')}</div>`;
}
function createView() {
  const c = S.create;
  const ch = (k, v, b, s) => `<button class="choice" data-act="setCreate" data-k="${k}" data-v="${v}" aria-pressed="${String(c[k]) === String(v)}"><b>${b}</b><span>${s}</span></button>`;
  return `<div class="sheet"><div class="sheet-head"><button class="back" data-act="home" aria-label="back">←</button><h2>${S.practice ? 'Practice at the mandi' : 'Open a new room'}</h2></div>${S.practice ? '<p class="small muted" style="margin-top:-.6rem">You and bots, right here in this browser. Nothing is sent to a server.</p>' : ''}
    <div class="field"><label for="nick">Your name at the mandi</label><input id="nick" class="input" data-bind="nick" maxlength="16" value="${esc(S.nick)}" placeholder="e.g. Anu, Raju, Gulnaz" autocomplete="nickname"></div>
    <div class="field"><span class="label">Your face in the bazaar</span>${avatarPicker()}</div>
    <div class="field"><span class="label">Players</span><div class="choices">${ch('size', 4, 4, '1 of each role')}${ch('size', 5, 5, '+1 Dukaandaar')}${ch('size', 6, 6, '+1 Kisan')}</div><div class="hint">Bots can fill any empty seat from the lobby.</div></div>
    <div class="field"><span class="label">Season length</span><div class="choices">${ch('days', 1, 1, 'one day · 10 min')}${ch('days', 3, 3, '3 days · 30 min')}${ch('days', 6, 6, 'full · 60 min')}</div></div>
    <div class="field"><span class="label">Pace</span><div class="choices">${ch('pace', 'brisk', 'Tez', 'brisk timers')}${ch('pace', 'standard', 'Theek', 'standard')}${ch('pace', 'relaxed', 'Aaram', 'relaxed')}</div></div>
    <button class="btn primary block" data-act="create" ${S.busy ? 'disabled' : ''}>${S.practice ? 'Start practice' : 'Open the room'}</button></div>`;
}
function joinView() {
  return `<div class="sheet"><div class="sheet-head"><button class="back" data-act="home" aria-label="back">←</button><h2>Join a room</h2></div>
    <div class="field"><label for="code">Room code</label><input id="code" class="input code-input" data-bind="joinCode" maxlength="4" value="${esc(S.joinCode)}" placeholder="K7QM" autocapitalize="characters" autocomplete="off"></div>
    <div class="field"><label for="nick">Your name at the mandi</label><input id="nick" class="input" data-bind="nick" maxlength="16" value="${esc(S.nick)}" placeholder="e.g. Anu, Raju, Gulnaz"><div class="hint">Rejoining a game on another device? Use the same name, then your PIN.</div></div>
    ${S.needPin ? `<div class="field"><label for="pin">Rejoin PIN</label><input id="pin" class="input code-input" data-bind="pin" inputmode="numeric" maxlength="4" value="${esc(S.pin)}"><div class="hint">Shown privately on your role card. Five wrong tries lock remote rejoin.</div></div>` : `<div class="field"><span class="label">Your face in the bazaar</span>${avatarPicker()}</div>`}
    <button class="btn primary block" data-act="join" ${S.busy ? 'disabled' : ''}>${S.needPin ? 'Rejoin my seat' : 'Join'}</button></div>`;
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
  return `<div class="lobby fade-in"><div class="lobby-top"><div class="row between"><span class="sign">Chai stall · Highway Darwaza</span><button class="btn small ghost" style="color:#fff1cf;border-color:#fff1cf" data-act="leave">Leave</button></div>
      <div class="code-tile" aria-label="Room code ${room.code}">${room.code.split('').map((c) => `<span>${c}</span>`).join('')}</div>
      <div class="lobby-settings">${S.local ? '<span class="pill">practice · this device only</span>' : ''}<span class="pill">${room.size} players</span><span class="pill">${room.days} day${room.days > 1 ? 's' : ''}</span><span class="pill">${{ brisk: 'Tez', standard: 'Theek', relaxed: 'Aaram' }[room.pace]} pace</span></div>
      <div class="share-row"><a class="btn small gold" href="${wa}" target="_blank" rel="noopener">Share on WhatsApp</a><button class="btn small" data-act="copy" data-v="${esc(url)}">Copy link</button></div></div>
    <div class="stall"><h3>Who’s here</h3><p class="small muted">Roles are dealt at random once every seat is filled, and never re-dealt.</p>
      <div class="benches">${room.seats.map((s) => `<div class="bench ${S.seenSeats?.has(s.nick) ? '' : 'new'}">${avatarSVG(AVATARS.find((a) => a.id === s.avatar), 64, { k: 'lob' + s.i })}<div class="nick">${esc(s.nick)}${s.bot ? ' 🤖' : ''}</div>${s.host ? '<span class="tag">host</span>' : s.i === you.seat ? '<span class="tag">you</span>' : ''}${s.away ? '<div class="tiny muted">away</div>' : ''}${you.host && s.i !== you.seat && !startIn ? `<button class="x" data-act="kick" data-seat="${s.i}" aria-label="remove ${esc(s.nick)}">✕</button>` : ''}</div>`).join('')}
        ${Array.from({ length: empty }, () => `<div class="bench empty"><svg class="kulhad" viewBox="0 0 40 40"><path d="M8 12 H32 L28 34 H12Z" fill="#c1693c" stroke="#2b1a10" stroke-width="1.8"/><path d="M14 8 q2 -4 0 -6 M20 8 q2 -4 0 -6 M26 8 q2 -4 0 -6" stroke="#7d6650" fill="none"/></svg><div class="nick">Khaali</div></div>`).join('')}</div>
      ${startIn != null ? `<div class="countdown">Roles are dealt in ${startIn}…</div>` : you.host && empty ? `<button class="btn blue block" data-act="bots">Fill ${empty} empty seat${empty > 1 ? 's' : ''} with bots</button><p class="tiny muted" style="text-align:center">Or wait for friends to join with the code.</p>` : empty ? `<p class="small" style="text-align:center">Waiting for ${empty} more. The host can call in bots.</p>` : ''}
      <div class="field" style="margin-top:1rem"><span class="label">Change your face</span>${avatarPicker(taken)}</div></div></div>`;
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
  const title = p ? p.name : ph === 'reveal' ? 'Role reveal' : ph === 'audit' ? 'Hisaab-kitaab' : 'Mandi Report';
  const sub = p ? `Din ${game.day} of ${game.days} · ${p.en} · ${roleName(me.role, a)}` : `${roleName(me.role, a)} · Room ${room.code}`;
  const top = `<header class="topbar"><div class="tb-row">
      <div class="lanterns" aria-label="Day ${game.day} of ${game.days}">${Array.from({ length: game.days }, (_, i) => lantern(i < game.day, i + 1 === game.peakDay, 13)).join('')}</div>
      <div class="tb-phase"><div class="ph">${title}</div><div class="sub">${esc(sub)}</div></div>
      ${['report'].includes(ph) || room.state !== 'game' ? '' : `<div class="timer" data-timer><svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="21" fill="rgba(0,0,0,.25)" stroke="rgba(255,241,207,.2)" stroke-width="4"/><circle data-ring cx="25" cy="25" r="21" fill="none" stroke="#f2c94c" stroke-width="4" stroke-linecap="round" stroke-dasharray="132" stroke-dashoffset="0"/></svg><span class="t" data-t>–</span></div>`}
      <div class="score-chip">${myRank ? `<b>${myRank.score.toFixed(1)}</b><span>rank ${myRank.rank}/${room.seats.length}</span>` : `<b>${emblem(me.role, 26, '#f2c94c')}</b>`}</div></div>
      ${p ? `<div class="rail">${PHASES.map((x, i) => `<div class="${i < phaseIdx(ph) ? 'done' : i === phaseIdx(ph) ? 'now' : ''}" title="${x.name}"></div>`).join('')}</div>` : ''}</header>`;
  let body = '';
  if (room.state === 'void') body = `<div class="content"><div class="panel">${corners()}<h3>The match was ended by a vote</h3><p>No result is recorded. Thank you for coming to the mandi.</p><button class="btn primary" data-act="home">Back to the gate</button></div></div>`;
  else if (S.tab === 'mandi') body = phaseBody(c);
  else if (S.tab === 'board') body = `<div class="content">${boardTab(c)}</div>`;
  else if (S.tab === 'khabar') body = `<div class="content">${feedTab(c)}</div>`;
  else body = `<div class="content">${mineTab(c)}</div>`;
  const newFeed = game.feed.length > S.seenFeed && S.tab !== 'khabar';
  const tabs = ph === 'reveal' ? '' : `<nav class="tabs" role="tablist">${[['mandi', 'Mandi', icoMandi], ['board', 'Board', icoBoard], ['khabar', 'Khabar', icoKhabar], ['mine', 'Mera', icoMine]].map(([k, l, ic]) => `<button class="tab" role="tab" data-act="tab" data-v="${k}" aria-selected="${S.tab === k}">${ic()}${l}${k === 'khabar' && newFeed ? '<span class="dot"></span>' : ''}</button>`).join('')}</nav>`;
  return `<div class="game">${top}${body}${tabs}</div>${S.guide && ph !== 'reveal' ? guideSheet(c) : ''}`;
}

function phaseBody(c) {
  const ph = c.game.phase;
  if (ph === 'reveal') return V.revealView(c);
  if (ph === 'audit') return V.auditView(c);
  const inner = { khabar: V.khabarView, taiyaari: V.taiyaariView, boli: V.boliView, bazaar: V.bazaarView, kaamkaaj: V.kaamkaajView, hisaab: V.hisaabView, report: V.reportView }[ph];
  const side = ph !== 'report' && ph !== 'audit' ? `<div class="side">${sidePanel(c)}</div>` : '';
  const coach = ph !== 'report' ? coachStrip(c) : '';
  return `<div class="content"><div class="game-grid"><div>${coach}${inner ? inner(c) : ''}</div>${window.innerWidth >= 900 ? side : ''}</div></div>`;
}
function sidePanel(c) { return `<div class="panel">${corners()}<h3>Leaderboard</h3>${V.leaderboard(c)}</div><div class="panel">${corners()}<h3>Roads</h3>${V.rivalsRoads(c)}</div><div class="panel">${corners()}<h3>Khabar</h3>${feedList(c, 12)}</div>`; }

function boardTab(c) {
  const { game } = c;
  const jl = game.jaanch.slice().reverse();
  return `<div class="panel">${corners()}<div class="kicker">Live · public</div><h3>Leaderboard</h3>${V.leaderboard(c)}</div>
    <div class="panel">${corners()}<h3>Saunchiraiya’s feathers</h3><div class="row">${bird(54, game.bird?.song === 'silent' ? 'silent' : 'hum')}<div><b class="price-big">${game.bird?.feathers ?? 12}/12</b> feathers glow<div class="tiny muted">Lit feathers = share of inspected goods found honest.</div></div></div></div>
    <div class="panel">${corners()}<h3>Jaanch flags</h3>${jl.length ? jl.map((j) => `<div class="row small" style="padding:.25rem 0;border-bottom:1px dashed var(--sand3)"><b style="color:${j.caught ? 'var(--bad)' : 'var(--good)'}">${j.caught ? '✕ caught' : '✓ honest'}</b> Day ${j.day}: ${esc(c.room.seats[j.seat]?.nick || 'NPC')} · ${cname(j.comm)} ${j.where === 'lot' ? 'lot' : 'stock'}${j.units === 0 ? ' (none held)' : ''}</div>`).join('') : '<div class="empty-note">No inspections yet.</div>'}</div>
    <div class="panel">${corners()}<h3>Roads</h3>${V.rivalsRoads(c)}</div>
    <div class="panel">${corners()}<h3>Lots today</h3>${game.lots.map((l) => `<div class="row small" style="padding:.2rem 0">${produce(l.comm, 22)} ${l.qty} ${cname(l.comm)} ${grade(l.decl)} · ${l.npc ? 'NPC farmers' : esc(c.room.seats[l.seller].nick)}${l.sold != null ? ` · sold ${l.sold}` : ''}</div>`).join('') || '<div class="empty-note">No lots.</div>'}</div>
    ${c.room.state === 'game' ? `<div class="panel">${corners()}<h3>End the match early</h3><p class="small muted">Needs more than half of the human players. An ended match has no result.</p><button class="btn small ${c.you.voted ? 'gold' : 'ghost'}" data-act="endVote">${c.you.voted ? 'Withdraw my vote' : 'Vote to end'} (${c.room.endVotes})</button> <button class="btn small ghost" data-act="leave">Step away</button></div>` : ''}
    <div class="panel">${corners()}<h3>Settings</h3><div class="row between"><span>Mandi sounds and haptics</span><button class="snd" data-act="mute" aria-pressed="${!isMuted()}">${isMuted() ? 'Off' : 'On'}</button></div><button class="btn small ghost" style="margin-top:.5rem" data-act="guide">Open the guide</button></div>`;
}
function feedList(c, n = 80) {
  return `<ul class="feed">${c.game.feed.slice(-n).reverse().map((f) => `<li><span class="d">D${f.day}</span><span class="${f.kind}">${esc(f.text)}</span></li>`).join('')}</ul>`;
}
function feedTab(c) { S.seenFeed = c.game.feed.length; return `<div class="panel">${corners()}<div class="kicker">Mandi loudspeaker and WhatsApp Khabar</div><h3>Khabar</h3>${feedList(c)}</div>`; }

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

const svgI = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const icoMandi = () => svgI('<path d="M3 10 L12 4 L21 10"/><path d="M3 10 q2.25 3 4.5 0 q2.25 3 4.5 0 q2.25 3 4.5 0 q2.25 3 4.5 0"/><path d="M5 13 V20 H19 V13"/><path d="M10 20 V15 H14 V20"/>');
const icoBoard = () => svgI('<path d="M4 18 C8 18 8 6 12 6 S16 18 20 18"/><circle cx="4" cy="18" r="1.6"/><circle cx="12" cy="6" r="1.6"/><circle cx="20" cy="18" r="1.6"/>');
const icoKhabar = () => svgI('<path d="M4 9 H8 L15 5 V19 L8 15 H4 Z"/><path d="M18 9 q2 3 0 6"/>');
const icoMine = () => svgI('<path d="M6 4 H18 V20 H6 Z"/><path d="M9 8 H15 M9 12 H15 M9 16 H13"/>');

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
  setPath(S.drafts, b, num ? +v : v);
  if (e.target.type === 'range') {
    const show = app.querySelector(`[data-show="${CSS.escape(b)}"]`); if (show) show.textContent = rs(+v);
    const sh = app.querySelector(`[data-share="${CSS.escape(b)}"]`); if (sh) sh.textContent = Math.round(+v / +sh.dataset.ref * 100) + '% of bhaav';
  }
});
app.addEventListener('change', (e) => { const b = e.target.dataset.bind; if (b && !TOP.includes(b)) render(); });

app.addEventListener('click', async (e) => {
  const st = e.target.closest('[data-step]');
  if (st) { const b = st.dataset.step; const cur = +(getPath(S.drafts, b) || 0); setPath(S.drafts, b, clamp(cur + +st.dataset.d, +st.dataset.min, +st.dataset.max)); render(); return; }
  const sg = e.target.closest('[data-seg]');
  if (sg) { const raw = sg.dataset.v; setPath(S.drafts, sg.dataset.seg, isNaN(+raw) || raw === '' ? raw : +raw); render(); return; }
  const t = e.target.closest('[data-act]'); if (!t) return;
  const a = t.dataset.act;
  const d = S.drafts;
  try {
    switch (a) {
      case 'home': forget(); S.needPin = false; go('home'); break;
      case 'goCreate': S.practice = false; go('create'); break;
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
          if (S.local) { onState(await api('bots', seatBody())); } else history.replaceState(null, '', '?join=' + j.room.code);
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
      case 'leave': { await api('leave', seatBody()); forget(); history.replaceState(null, '', here()); go('home'); break; }
      case 'copy': navigator.clipboard?.writeText(t.dataset.v).then(() => toast('Link copied.')).catch(() => toast(t.dataset.v)); break;
      case 'bots': onState(await api('bots', seatBody())); break;
      case 'kick': onState(await api('kick', { ...seatBody(), seat: +t.dataset.seat })); break;
      case 'tab': S.tab = t.dataset.v; render(); window.scrollTo({ top: 0 }); break;
      case 'mute': setMuted(!isMuted()); if (!isMuted()) play('bell'); render(); break;
      case 'guide': S.guide = true; render(); break;
      case 'closeGuide': S.guide = false; render(); break;
      case 'ready': await act({ type: 'ready', value: t.dataset.v === '1' }); break;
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
        if (ex) ex.qty += +t.dataset.q; else d.wanted.push({ comm: c, qty: +t.dataset.q, min: t.dataset.m, max: 0 });
        render(); break;
      }
      case 'dropLine': d.wanted.splice(+t.dataset.i, 1); render(); break;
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
});
function confirmRelabel() {
  if (S.drafts.relabelOk) return true;
  S.drafts.relabelOk = true;
  toast('Tap again to declare it one grade higher. It is a violation if caught.', true);
  return false;
}

// ---------- Boot ----------
(async function boot() {
  const m = location.pathname.match(/\/join\/([A-Za-z0-9]{4})$/) || location.search.match(/[?&]join=([A-Za-z0-9]{4})/);
  // Is the online room server here? (A static copy of the game only offers practice.)
  try { const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'peek', code: 'ZZZZ' }) }); const j = await r.json(); S.offline = !(j && j.t); } catch { S.offline = true; }
  if (S.saved) {
    const j = await api('resume', seatBody()).catch(() => null);
    if (j && j.t === 'state' && (!m || m[1].toUpperCase() === j.room.code)) { onState(j); startPoll(); return; }
    if (!j || j.t !== 'state') forget();
  }
  if (m) { S.joinCode = m[1].toUpperCase(); go('join'); return; }
  go('home');
})();
app.addEventListener('scroll', (e) => {
  const tr = e.target; if (!tr.dataset || !('primer' in tr.dataset)) return;
  const i = Math.round(tr.scrollLeft / (tr.firstElementChild?.offsetWidth || 1));
  app.querySelectorAll('[data-pdot]').forEach((d) => d.classList.toggle('on', +d.dataset.pdot === i));
}, true);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.saved && S.polling) { clearTimeout(S.polling); startPoll(); } });
window.addEventListener('resize', () => { if (S.screen === 'room') render(); });

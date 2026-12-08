// Mandi sounds, synthesised live with Web Audio: no audio files, nothing to download.
// A temple-ish ghanta for each phase, brass coins, a lac seal thump, paper chits, the sparrow.
let ctx = null, master = null;
let muted = localStorage.getItem('sm_mute') === '1';

function ac() {
  if (muted) return null;
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// Browsers only allow sound after a tap, so wake the context on the first one.
addEventListener('pointerdown', () => { if (!muted) ac(); }, { once: true, capture: true });

export const isMuted = () => muted;
export function setMuted(v) { muted = v; localStorage.setItem('sm_mute', v ? '1' : '0'); if (v && ctx) ctx.suspend(); else ac(); }

function tone(f, t0, dur, { type = 'sine', gain = 0.3, attack = 0.005, to = null, dest = null } = {}) {
  const a = ctx; const o = a.createOscillator(); const g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest || master); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(t0, dur, { gain = 0.2, freq = 1200, q = 1, type = 'bandpass' } = {}) {
  const a = ctx; const len = Math.ceil(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const s = a.createBufferSource(); s.buffer = buf;
  const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = a.createGain(); g.gain.value = gain;
  s.connect(f); f.connect(g); g.connect(master); s.start(t0);
}

const SOUNDS = {
  // Bronze ghanta: inharmonic partials that ring out.
  bell() { const t = ctx.currentTime; [[392, .28, 2.4], [392 * 2.76, .12, 1.4], [392 * 5.4, .06, .8], [392 * 1.5, .08, 1.8]].forEach(([f, g, d]) => tone(f, t, d, { gain: g })); noise(t, .05, { gain: .15, freq: 3000 }); },
  // Two brass coins on a wooden counter.
  coin() { const t = ctx.currentTime; [0, .07].forEach((dt, i) => { tone(2200 + i * 300, t + dt, .35, { type: 'triangle', gain: .12 }); tone(3300 + i * 410, t + dt, .2, { gain: .06 }); }); noise(t, .03, { gain: .12, freq: 5000 }); },
  // Red lac pressed by a brass seal: a soft, low thump.
  seal() { const t = ctx.currentTime; tone(150, t, .22, { gain: .5, to: 60 }); noise(t, .08, { gain: .25, freq: 400, type: 'lowpass' }); },
  // Paper chit being turned over.
  flip() { const t = ctx.currentTime; noise(t, .09, { gain: .18, freq: 2500, q: .7 }); },
  // Soft wooden tap for every ordinary button.
  tap() { const t = ctx.currentTime; tone(520, t, .06, { type: 'triangle', gain: .07, to: 380 }); },
  // Clock-tower tick in the last seconds.
  tick() { const t = ctx.currentTime; tone(1500, t, .04, { type: 'square', gain: .025 }); },
  // The golden sparrow: three quick rising chirps.
  chirp() { const t = ctx.currentTime; [0, .13, .26].forEach((dt, i) => tone(2600 + i * 250, t + dt, .09, { gain: .07, to: 3600 + i * 300 })); },
  // A mistake: two dull wooden knocks.
  err() { const t = ctx.currentTime; [0, .11].forEach((dt) => tone(180, t + dt, .09, { type: 'triangle', gain: .18, to: 120 })); },
  // A small fanfare in Raag Bhupali (Sa Re Ga Pa Dha) for the audit night.
  sings() { const t = ctx.currentTime; [523, 587, 659, 784, 880, 1047].forEach((f, i) => { tone(f, t + i * .16, .5, { type: 'triangle', gain: .12 }); tone(f / 2, t + i * .16, .5, { gain: .05 }); }); setTimeout(() => SOUNDS.chirp(), 1100); },
  soft() { const t = ctx.currentTime; [659, 587, 523].forEach((f, i) => tone(f, t + i * .3, .8, { type: 'triangle', gain: .1 })); },
  flies() { const t = ctx.currentTime; [523, 466, 392, 349].forEach((f, i) => tone(f, t + i * .35, .9, { type: 'sine', gain: .1 })); },
};

export function play(name) {
  try { if (!ac() || !SOUNDS[name]) return; SOUNDS[name](); } catch { /* sound is a garnish, never a blocker */ }
}
export function buzz(ms = 20) { if (!muted && navigator.vibrate) try { navigator.vibrate(ms); } catch {} }

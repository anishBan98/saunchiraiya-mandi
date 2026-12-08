// Mandi sounds, synthesised live with Web Audio: no audio files, nothing to download.
// Quiet, natural cues: a distant bell between phases, a coin, a paper chit, a muffled seal.
let ctx = null, master = null;
let muted = localStorage.getItem('sm_mute') === '1';

function ac() {
  if (muted) return null;
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// Browsers only allow sound after a tap, so wake the context on the first one.
addEventListener('pointerdown', () => { if (!muted) ac(); }, { once: true, capture: true });

export const isMuted = () => muted;
export function setMuted(v) { muted = v; localStorage.setItem('sm_mute', v ? '1' : '0'); if (v && ctx) ctx.suspend(); else ac(); }

let verb = null;
// A short, dark room reverb built from decaying noise, so cues sit in a space instead of in your ear.
function room() {
  if (verb) return verb;
  const a = ctx, len = Math.floor(a.sampleRate * 1.6), ir = a.createBuffer(2, len, a.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  verb = a.createConvolver(); verb.buffer = ir;
  const wet = a.createGain(); wet.gain.value = 0.22; const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
  verb.connect(lp); lp.connect(wet); wet.connect(master);
  return verb;
}
function out(node) { node.connect(master); node.connect(room()); }

function tone(f, t0, dur, { type = 'sine', gain = 0.1, attack = 0.004, to = null } = {}) {
  const a = ctx; const o = a.createOscillator(); const g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); out(g); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(t0, dur, { gain = 0.08, freq = 1200, q = 0.8, type = 'bandpass', curve = 2 } = {}) {
  const a = ctx; const len = Math.ceil(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** curve;
  const s = a.createBufferSource(); s.buffer = buf;
  const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = a.createGain(); g.gain.value = gain;
  s.connect(f); f.connect(g); out(g); s.start(t0);
}
// A struck brass bell: a few inharmonic partials, each decaying at its own rate, plus a soft strike.
function brass(f, t, gain, decay) {
  [[1, 1, 1], [2.32, .35, .55], [4.07, .14, .3], [0.5, .25, 1.2]].forEach(([m, g, d]) => tone(f * m, t, decay * d, { gain: gain * g, attack: .002 }));
  noise(t, .02, { gain: gain * .6, freq: 4000, q: .6, curve: 4 });
}

const SOUNDS = {
  // Phase change: one distant temple bell.
  bell() { brass(587, ctx.currentTime, .05, 2.6); },
  // Money settles: a single small coin on wood.
  coin() { const t = ctx.currentTime; tone(3150, t, .16, { type: 'triangle', gain: .025 }); tone(4720, t + .004, .1, { gain: .012 }); noise(t, .015, { gain: .04, freq: 6000, curve: 5 }); },
  // Commit a sealed choice: a muffled press, felt more than heard.
  seal() { const t = ctx.currentTime; tone(110, t, .14, { gain: .09, to: 70 }); noise(t, .05, { gain: .05, freq: 500, type: 'lowpass', curve: 3 }); },
  // A paper chit turning over.
  flip() { const t = ctx.currentTime; noise(t, .07, { gain: .035, freq: 2800, q: .5, curve: 1.5 }); noise(t + .05, .05, { gain: .02, freq: 1800, q: .5 }); },
  // Small confirmation: a dry wooden click.
  tap() { const t = ctx.currentTime; noise(t, .012, { gain: .05, freq: 1700, q: 2, curve: 6 }); },
  // The last three seconds: a faint clock tick.
  tick() { const t = ctx.currentTime; noise(t, .01, { gain: .035, freq: 3500, q: 3, curve: 8 }); },
  // The sparrow: one short, quiet chirp.
  chirp() { const t = ctx.currentTime; tone(4200, t, .07, { gain: .012, to: 5600 }); tone(4600, t + .1, .05, { gain: .008, to: 5900 }); },
  // Something didn't go through: a low, soft knock.
  err() { const t = ctx.currentTime; tone(150, t, .1, { type: 'triangle', gain: .06, to: 110 }); },
  // Endings of the audit night: just the bell, telling it plainly.
  sings() { const t = ctx.currentTime; brass(784, t, .05, 3.2); brass(1175, t + .45, .03, 2.8); setTimeout(() => SOUNDS.chirp(), 1500); },
  soft() { brass(659, ctx.currentTime, .04, 3); },
  flies() { brass(392, ctx.currentTime, .05, 3.4); },
};

export function play(name) {
  try { if (!ac() || !SOUNDS[name]) return; SOUNDS[name](); } catch { /* sound is a garnish, never a blocker */ }
}
export function buzz(ms = 20) { if (!muted && navigator.vibrate) try { navigator.vibrate(ms); } catch {} }

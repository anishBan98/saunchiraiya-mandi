// Small helpers shared by the screens.
import { COMMS, ROLE_INFO, GRADES, MULT, BAND } from './data.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const rs = (n) => '₹' + Math.round(n || 0).toLocaleString('en-IN');
export const pct = (x) => Math.round((x || 0) * 100) + '%';
export const cname = (c) => COMMS[c]?.name || c;
export const gi = (g) => GRADES.indexOf(g);
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const sum = (a, f = (x) => x) => a.reduce((s, x) => s + f(x), 0);

export function ref(game, c, g = 'B') { return COMMS[c].base * MULT[g] * (game.ma?.[c] ?? 1); }
export function band(game, c, g = 'B') { const r = ref(game, c, g); return [Math.ceil(r * BAND[0]), Math.floor(r * BAND[1])]; }

export const grade = (g, extra = '') => g ? `<span class="grade ${g} ${extra}" title="Grade ${g}">${g}</span>` : '';

export function corners() {
  const c = `<svg viewBox="0 0 22 22"><path d="M2 20 V8 C2 4 4 2 8 2 H20" fill="none" stroke="#b8862b" stroke-width="2"/><circle cx="6" cy="6" r="2.4" fill="#d9a52b" stroke="#2b1a10" stroke-width="1"/><path d="M10 2 q2 4 0 8 M2 10 q4 2 8 0" fill="none" stroke="#b8862b" stroke-width="1.2"/></svg>`;
  return ['tl', 'tr', 'bl', 'br'].map((p) => `<span class="corner ${p}">${c}</span>`).join('');
}

export function stepper(bind, val, min = 0, max = 999, step = 1) {
  return `<span class="stepper"><button type="button" data-step="${bind}" data-d="${-step}" data-min="${min}" data-max="${max}" aria-label="less">−</button><input inputmode="numeric" type="number" data-bind="${bind}" value="${val}" min="${min}" max="${max}" aria-label="quantity"><button type="button" data-step="${bind}" data-d="${step}" data-min="${min}" data-max="${max}" aria-label="more">+</button></span>`;
}

export function priceSlider(bind, val, lo, hi, refP) {
  const v = clamp(Math.round(val), lo, hi);
  const share = refP ? Math.round((v / refP) * 100) : null;
  return `<div class="brass-range"><div class="row between"><span class="price-big num" data-show="${bind}">${rs(v)}</span>${share != null ? `<span class="tiny muted" data-share="${bind}" data-ref="${refP}">${share}% of bhaav</span>` : ''}</div>
    <input class="slider" type="range" min="${lo}" max="${hi}" step="1" value="${v}" data-bind="${bind}" aria-label="price">
    <div class="ticks"><span>${rs(lo)} floor</span><span>${rs(refP || 0)} bhaav</span><span>${rs(hi)} ceiling</span></div></div>`;
}

export function seg(bind, val, opts, disabledFn = () => false) {
  return `<span class="seg" role="group">${opts.map((o) => `<button type="button" data-seg="${bind}" data-v="${o.v}" aria-pressed="${String(o.v) === String(val)}" ${disabledFn(o.v) ? 'disabled' : ''}>${o.l}</button>`).join('')}</span>`;
}

export function dis({ h = [], m = [], u = [] }, open = true) {
  const b = `<div class="dis">${h.slice(0, 2).map((t) => `<div class="h"><i lang="hi">लाभ</i><span>${t}</span></div>`).join('')}${m.slice(0, 2).map((t) => `<div class="m"><i lang="hi">घाटा</i><span>${t}</span></div>`).join('')}${u.slice(0, 2).map((t) => `<div class="u"><i lang="hi">पता?</i><span>${t}</span></div>`).join('')}</div>`;
  return open ? b : `<details class="dis-wrap"><summary>Weigh it up</summary>${b}</details>`;
}

export function kpiBars(k) {
  return k.kpis.map((x) => {
    const w = clamp(x.score / 120 * 100, 0, 100);
    const val = x.fmt === 'x' ? x.ratio.toFixed(2) + '×' : pct(x.ratio);
    const bench = x.fmt === 'x' ? x.bench.toFixed(2) + '×' : pct(x.bench);
    return `<div class="kpi"><div class="row"><span><b>${x.name}</b> <span class="tiny muted">${x.w}%</span></span><span class="num">${val} <span class="tiny muted">/ ${bench}</span> · <b>${Math.round(x.score)}</b></span></div><div class="bar"><i style="width:${w}%"></i><u title="benchmark"></u></div></div>`;
  }).join('');
}

export function roleName(role, avatar) {
  if (role === 'M') return avatar?.g === 'f' ? 'Mandi Maalkin' : 'Mandi Maalik';
  return ROLE_INFO[role]?.name || '';
}

export function sparkline(series, w = 300, h = 80) {
  if (!series || series.length < 1) return '';
  const max = Math.max(110, ...series), min = 0;
  const pts = series.map((v, i) => [series.length === 1 ? w / 2 : (i / (series.length - 1)) * (w - 20) + 10, h - 10 - ((v - min) / (max - min)) * (h - 20)]);
  const bench = h - 10 - ((100 - min) / (max - min)) * (h - 20);
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="M0 ${bench} H${w}" stroke="#b8862b" stroke-dasharray="4 4"/><text x="${w - 4}" y="${bench - 4}" text-anchor="end" font-size="10" fill="#7d6650">benchmark 100</text>
    <polyline fill="none" stroke="#9b2226" stroke-width="3" stroke-linejoin="round" points="${pts.map((p) => p.join(',')).join(' ')}"/>
    ${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#f2c94c" stroke="#2b1a10"/><text x="${p[0]}" y="${h - 1}" font-size="9" text-anchor="middle" fill="#7d6650">D${i + 1}</text>`).join('')}</svg>`;
}

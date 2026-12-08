// Art for Saunchiraiya Mandi: painted portraits, card medallions and carved symbols from the game's art,
// plus hand-built SVG for the sparrow, the skyline and small ornaments.
const INK = '#2b1a10';

export const PAL = {
  sand: '#f3e2bf', sand2: '#e8cf9c', maroon: '#6d1624', red: '#9b2226', gold: '#d9a52b', gold2: '#f2c94c',
  blue: '#24438f', indigo: '#1b2c5e', green: '#3f7a35', marigold: '#e0801c', ink: INK, cream: '#fbf3e1',
};
export const ROLE_COL = { K: '#3f7a35', D: '#24438f', G: '#d9771a', M: '#7a1f2b' };

// ---------- Avatars ----------
function avatarSVGOld(a, size = 64, opts = {}) {
  if (!a) return '';
  const id = 'av' + a.id + (opts.k || '');
  const ring = opts.ring || PAL.gold;
  const s = a.skin, c = a.cloth, ac = a.accent;
  const hairCol = a.age === 'old' ? '#d8d2c8' : '#1e130c';
  let back = '', front = '';
  switch (a.head) {
    case 'odhni': // older woman, odhni over head
      back = `<path d="M14 66 C10 34 22 14 40 13 C58 14 70 34 66 66 Z" fill="${c}" stroke="${INK}" stroke-width="2"/>
              <path d="M18 60 C16 38 26 22 40 21 C54 22 64 38 62 60" fill="none" stroke="${ac}" stroke-width="3" stroke-dasharray="1 4" stroke-linecap="round"/>`;
      front = `<path d="M24 30 C28 20 52 20 56 30 C50 25 30 25 24 30Z" fill="${hairCol}"/>`;
      break;
    case 'dupatta':
      back = `<path d="M16 64 C14 36 24 16 40 15 C56 16 66 36 64 64 Z" fill="${c}" stroke="${INK}" stroke-width="2"/>
              <path d="M17 50 Q40 58 63 50" fill="none" stroke="${ac}" stroke-width="2.5"/>`;
      front = `<path d="M25 31 C28 21 52 21 55 31 C50 26 30 26 25 31Z" fill="${hairCol}"/>`;
      break;
    case 'bun':
      back = `<circle cx="40" cy="15" r="7" fill="${hairCol}" stroke="${INK}" stroke-width="2"/>`;
      front = `<path d="M23 34 C22 20 58 20 57 34 C52 26 46 24 40 24 C32 24 26 28 23 34Z" fill="${hairCol}" stroke="${INK}" stroke-width="1.5"/>`;
      break;
    case 'braid':
      back = `<path d="M24 34 C22 46 22 56 26 62" stroke="${hairCol}" stroke-width="7" stroke-linecap="round" fill="none"/>`;
      front = `<path d="M23 35 C21 19 59 19 57 35 C54 27 46 23 40 23 C33 23 26 27 23 35Z" fill="${hairCol}" stroke="${INK}" stroke-width="1.5"/>`;
      break;
    case 'short':
      front = `<path d="M24 32 C22 18 58 16 56 32 C54 26 50 22 40 23 C32 23 27 26 24 32Z" fill="${hairCol}" stroke="${INK}" stroke-width="1.5"/>
               <path d="M30 20 L36 16 L40 20 L46 15 L50 20" fill="${hairCol}"/>`;
      break;
    case 'topi':
      front = `<path d="M26 26 C26 16 54 16 54 26 Z" fill="${ac === '#6b4e2e' ? '#f4efe4' : ac}" stroke="${INK}" stroke-width="2"/>
               <path d="M27 24 H53" stroke="${INK}" stroke-width="1" stroke-dasharray="2 2"/>`;
      break;
    case 'gamchha':
      front = `<path d="M23 30 C24 18 56 18 57 30 C50 27 30 27 23 30Z" fill="${ac}" stroke="${INK}" stroke-width="2"/>
               <path d="M26 26 H54 M27 22 H53" stroke="#b5462a" stroke-width="1.5"/>`;
      break;
    case 'safa':
      front = `<path d="M20 30 C18 12 62 12 60 30 C56 24 24 24 20 30Z" fill="${ac}" stroke="${INK}" stroke-width="2"/>
               <path d="M21 27 C30 18 50 18 59 27 M22 22 C32 15 48 15 58 22" stroke="#9b2226" stroke-width="2" fill="none"/>
               <path d="M58 26 C66 30 66 42 62 50" stroke="${ac}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
      break;
  }
  const face = `
    <ellipse cx="40" cy="36" rx="14" ry="15.5" fill="${s}" stroke="${INK}" stroke-width="2"/>
    <ellipse cx="26.5" cy="37" rx="2.5" ry="3.5" fill="${s}" stroke="${INK}" stroke-width="1.5"/>
    <ellipse cx="53.5" cy="37" rx="2.5" ry="3.5" fill="${s}" stroke="${INK}" stroke-width="1.5"/>
    <circle cx="35" cy="36" r="1.7" fill="${INK}"/><circle cx="45" cy="36" r="1.7" fill="${INK}"/>
    <path d="M33 32 q2-1.5 4 0 M43 32 q2-1.5 4 0" stroke="${INK}" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    <path d="M40 38 q-1.5 3.5 0.5 4" stroke="${INK}" stroke-width="1.2" fill="none" stroke-linecap="round"/>
    <path d="M35.5 45 q4.5 3.5 9 0" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <circle cx="31" cy="42" r="2.4" fill="#e07a5f" opacity=".35"/><circle cx="49" cy="42" r="2.4" fill="#e07a5f" opacity=".35"/>
    ${a.age === 'old' ? `<path d="M30 40 q2 1.5 4 0 M46 40 q2 1.5 4 0" stroke="${INK}" stroke-width=".8" fill="none" opacity=".6"/>` : ''}
    ${a.glasses ? `<g fill="none" stroke="${INK}" stroke-width="1.6"><circle cx="35" cy="36" r="4.4"/><circle cx="45" cy="36" r="4.4"/><path d="M39.4 36 h1.2"/></g>` : ''}
    ${a.moustache ? `<path d="M34 43 q3 -2.6 6 -.6 q3 -2 6 .6 q-3 1.4 -6 0 q-3 1.4 -6 0Z" fill="${a.age === 'old' ? '#e7e2da' : INK}" stroke="${INK}" stroke-width=".8"/>` : ''}
    ${a.beard ? `<path d="M27 40 C28 54 34 57 40 57 C46 57 52 54 53 40 C50 48 46 49 40 49 C34 49 30 48 27 40Z" fill="#ece7df" stroke="${INK}" stroke-width="1.5"/>` : ''}
    ${a.g === 'f' ? `<circle cx="26.5" cy="41.5" r="1.6" fill="${PAL.gold}" stroke="${INK}" stroke-width=".6"/><circle cx="53.5" cy="41.5" r="1.6" fill="${PAL.gold}" stroke="${INK}" stroke-width=".6"/>` : ''}`;
  const body = `<path d="M14 80 C14 62 26 54 40 54 C54 54 66 62 66 80 Z" fill="${c}" stroke="${INK}" stroke-width="2"/>
    <path d="M33 54 L40 64 L47 54" fill="none" stroke="${ac}" stroke-width="2.4"/>
    <path d="M35 51 h10 v5 h-10z" fill="${s}"/>`;
  return `<svg class="avatar" viewBox="0 0 80 80" width="${size}" height="${size}" role="img" aria-label="${a.name}">
    <defs><clipPath id="${id}c"><circle cx="40" cy="40" r="36"/></clipPath>
      <radialGradient id="${id}g" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#fff4d6"/><stop offset="1" stop-color="${opts.bg || '#f0cf8a'}"/></radialGradient></defs>
    <circle cx="40" cy="40" r="38" fill="${ring}" stroke="${INK}" stroke-width="2"/>
    <circle cx="40" cy="40" r="36" fill="url(#${id}g)"/>
    <g clip-path="url(#${id}c)">
      <g opacity=".18" fill="${INK}">${dots(40, 40, 34)}</g>
      ${back}${body}${face}${front}
    </g>
    <circle cx="40" cy="40" r="36" fill="none" stroke="${INK}" stroke-width="1.5"/>
  </svg>`;
}
function dots(cx, cy, r) {
  let o = '';
  for (let i = 0; i < 18; i++) { const t = (i / 18) * Math.PI * 2; o += `<circle cx="${(cx + Math.cos(t) * r * 0.86).toFixed(1)}" cy="${(cy + Math.sin(t) * r * 0.86).toFixed(1)}" r="1.1"/>`; }
  return o;
}

// ---------- Role emblems ----------
function emblemOld(role, size = 28, col) {
  const c = col || ROLE_COL[role];
  const g = {
    K: `<path d="M20 36 V18" stroke="${INK}" stroke-width="2"/><g fill="${PAL.gold2}" stroke="${INK}" stroke-width="1.4">
          <ellipse cx="20" cy="10" rx="3" ry="6"/><ellipse cx="14" cy="15" rx="2.6" ry="5.4" transform="rotate(-30 14 15)"/><ellipse cx="26" cy="15" rx="2.6" ry="5.4" transform="rotate(30 26 15)"/>
          <ellipse cx="12" cy="22" rx="2.4" ry="5" transform="rotate(-45 12 22)"/><ellipse cx="28" cy="22" rx="2.4" ry="5" transform="rotate(45 28 22)"/></g>
          <path d="M13 28 Q20 32 27 28" stroke="${PAL.red}" stroke-width="3" fill="none"/>`,
    D: `<path d="M6 16 L20 8 L34 16 Z" fill="${PAL.red}" stroke="${INK}" stroke-width="1.6"/>
        <path d="M6 16 q3.5 5 7 0 q3.5 5 7 0 q3.5 5 7 0 q3.5 5 7 0" fill="${PAL.gold2}" stroke="${INK}" stroke-width="1.4"/>
        <rect x="9" y="21" width="22" height="13" fill="${PAL.cream}" stroke="${INK}" stroke-width="1.6"/><rect x="16" y="25" width="8" height="9" fill="${c}" stroke="${INK}" stroke-width="1.2"/>`,
    G: `<path d="M10 16 H30 L32 35 H8 Z" fill="${PAL.gold2}" stroke="${INK}" stroke-width="1.6"/>
        <path d="M14 16 C14 6 26 6 26 16" fill="none" stroke="${INK}" stroke-width="2"/>
        <g fill="${PAL.red}">${[0, 1, 2, 3].map((i) => `<circle cx="${13 + i * 5}" cy="24" r="1.3"/><circle cx="${15.5 + i * 5}" cy="29" r="1.3"/>`).join('')}</g>`,
    M: `<path d="M20 7 V32 M12 34 H28" stroke="${INK}" stroke-width="2.2"/><path d="M8 13 H32" stroke="${INK}" stroke-width="2"/>
        <path d="M8 13 L4 24 H12 Z M32 13 L28 24 H36 Z" fill="${PAL.gold2}" stroke="${INK}" stroke-width="1.4"/>
        <path d="M3 24 q5 5 10 0 M27 24 q5 5 10 0" fill="${PAL.gold}" stroke="${INK}" stroke-width="1.4"/><circle cx="20" cy="7" r="2.5" fill="${PAL.gold}" stroke="${INK}"/>`,
  }[role] || '';
  return `<svg class="emblem" viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="${c}" opacity=".16"/>${g}</svg>`;
}

// ---------- Produce ----------
function produceOld(c, size = 30) {
  const g = {
    tomato: `<circle cx="20" cy="23" r="12" fill="#d63c2f" stroke="${INK}" stroke-width="1.8"/><path d="M14 18 q3 -3 6 0" stroke="#fff" stroke-width="1.5" fill="none" opacity=".6"/>
      <path d="M20 12 l-5 -2 l3 4 l-5 1 l5 2 l2 -1 l2 1 l5 -2 l-5 -1 l3 -4 l-5 2Z" fill="#3f8a3a" stroke="${INK}" stroke-width="1.1"/>`,
    onion: `<path d="M20 6 C22 12 33 16 32 26 C31 33 25 36 20 36 C15 36 9 33 8 26 C7 16 18 12 20 6Z" fill="#a8457a" stroke="${INK}" stroke-width="1.8"/>
      <path d="M20 9 C19 18 15 24 16 34 M20 9 C21 18 25 24 24 34" stroke="#e7b5cf" stroke-width="1.2" fill="none"/><path d="M18 36 l-1 3 M20 36 v3 M22 36 l1 3" stroke="${INK}" stroke-width="1"/>`,
    potato: `<path d="M8 22 C6 13 18 8 26 10 C35 12 36 24 31 30 C25 36 10 33 8 22Z" fill="#c4935a" stroke="${INK}" stroke-width="1.8"/>
      <g fill="#7b5532"><circle cx="15" cy="18" r="1.3"/><circle cx="25" cy="15" r="1.1"/><circle cx="27" cy="26" r="1.3"/><circle cx="17" cy="27" r="1"/></g>`,
    mango: `<path d="M12 12 C22 6 34 14 32 26 C30 36 16 37 11 29 C7 22 6 16 12 12Z" fill="#f2a71b" stroke="${INK}" stroke-width="1.8"/>
      <path d="M12 12 C16 10 26 12 30 20" fill="none" stroke="#e5582a" stroke-width="3" opacity=".5"/><path d="M14 11 C14 5 20 3 24 5 C21 7 18 9 14 11Z" fill="#3f8a3a" stroke="${INK}" stroke-width="1.2"/>`,
    banana: `<path d="M8 12 C10 28 22 35 34 30 C30 28 22 26 16 18 C13 14 12 10 8 12Z" fill="#f6d33c" stroke="${INK}" stroke-width="1.8"/>
      <path d="M12 9 C14 24 24 30 35 25 C30 24 23 21 18 14 C16 11 15 8 12 9Z" fill="#f8e070" stroke="${INK}" stroke-width="1.6"/><path d="M8 12 l-2 -3 l4 0Z" fill="#5a3b1d"/>`,
    milk: `<path d="M12 12 H28 L30 18 V34 C30 36 10 36 10 34 V18 Z" fill="#cfd6dc" stroke="${INK}" stroke-width="1.8"/>
      <path d="M10 22 H30" stroke="${INK}" stroke-width="1.2"/><rect x="14" y="7" width="12" height="5" rx="1.5" fill="#aab4bd" stroke="${INK}" stroke-width="1.6"/>
      <path d="M14 26 q6 3 12 0" stroke="#fff" stroke-width="2" fill="none"/>`,
    paneer: `<path d="M8 18 L20 12 L33 18 L21 24 Z" fill="#fff7e2" stroke="${INK}" stroke-width="1.6"/><path d="M8 18 V29 L21 35 V24 Z" fill="#f1e2bd" stroke="${INK}" stroke-width="1.6"/>
      <path d="M21 24 V35 L33 29 V18 Z" fill="#e6d2a3" stroke="${INK}" stroke-width="1.6"/><circle cx="15" cy="26" r=".9" fill="#c9b07c"/><circle cx="27" cy="27" r=".9" fill="#c9b07c"/>`,
    marigold: `<g stroke="${INK}" stroke-width="1.3">${Array.from({ length: 12 }, (_, i) => `<ellipse cx="20" cy="9" rx="4" ry="7" fill="${i % 2 ? '#f39c12' : '#e67e22'}" transform="rotate(${i * 30} 20 21)"/>`).join('')}
      <circle cx="20" cy="21" r="7" fill="#f5b041"/></g><circle cx="20" cy="21" r="3" fill="#d35400"/>`,
  }[c] || '';
  return `<svg class="produce" viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true">${g}</svg>`;
}

// ---------- The golden sparrow ----------
// A gilt sparrow cut like the wordmark's: one silhouette, metal gradients, a raised wing that beats.
let birdN = 0;
export function bird(size = 60, mood = 'sing', extra = '') {
  const id = 'sp' + (birdN++);
  const dull = mood === 'silent';
  const g = dull ? ['#d8c9a6', '#9d8a63', '#5e4d32', '#3b2f1f'] : ['#fff6cf', '#f4c95a', '#c7871d', '#6e420a'];
  const line = dull ? '#2a2016' : '#3a0a12';
  return `<svg class="bird bird-${mood} ${extra}" viewBox="0 0 100 76" width="${size}" height="${Math.round(size * 0.76)}" role="img" aria-label="The Saunchiraiya">
    <defs>
      <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${g[0]}"/><stop offset=".35" stop-color="${g[1]}"/><stop offset=".72" stop-color="${g[2]}"/><stop offset="1" stop-color="${g[3]}"/></linearGradient>
      <linearGradient id="${id}w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${g[0]}"/><stop offset=".5" stop-color="${g[1]}"/><stop offset="1" stop-color="${g[2]}"/></linearGradient>
      <radialGradient id="${id}h" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffd772" stop-opacity=".75"/><stop offset=".55" stop-color="#ffb43a" stop-opacity=".18"/><stop offset="1" stop-color="#ffb43a" stop-opacity="0"/></radialGradient>
    </defs>
    ${dull ? '' : `<ellipse class="halo" cx="52" cy="40" rx="48" ry="36" fill="url(#${id}h)"/>`}
    <g class="perch-legs" stroke="${line}" stroke-width="2.2" stroke-linecap="round"><path d="M50 60 L47 70 M47 70 h-5 M47 70 h4"/><path d="M60 59 L60 70 M60 70 h-5 M60 70 h4"/></g>
    <path d="M22 52 C24 36 38 27 54 27 C59 19 68 16 76 19 C81 21 85 26 86 31 L97 33 L86 37 C85 49 75 59 59 61 C47 63 35 61 28 57 L6 66 L15 55 Z" fill="url(#${id}b)" stroke="${line}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M36 54 C46 58 60 58 72 50" stroke="${g[0]}" stroke-opacity=".55" stroke-width="2" fill="none" stroke-linecap="round"/>
    <g class="wing wing-front"><path d="M38 44 C44 24 62 11 80 10 C72 22 64 38 46 52 Z" fill="url(#${id}w)" stroke="${line}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M48 44 C54 34 62 25 72 18 M44 48 C50 40 56 33 64 27" stroke="${g[2]}" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>
    <circle cx="77" cy="27" r="2.6" fill="${line}"/><circle cx="77.8" cy="26.2" r=".8" fill="#fff"/>
    ${mood === 'sing' ? `<g class="notes" fill="#ffe7a0" stroke="#3a0a12" stroke-width=".8"><path d="M88 14 v-9 l6 -1.5 v8" fill="none" stroke="#ffe7a0" stroke-width="1.6"/><circle cx="86.5" cy="14" r="2.2"/><circle cx="92.5" cy="12.5" r="2.2"/></g>` : ''}
  </svg>`;
}

// ---------- Clock tower with feathers ----------
export function clockTower(feathers = 12, mood = 'hum', size = 170) {
  let f = '';
  for (let i = 0; i < 12; i++) {
    const t = (-90 + i * 30) * Math.PI / 180;
    const x = 100 + Math.cos(t) * 46, y = 92 + Math.sin(t) * 46;
    const lit = i < feathers;
    f += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${-90 + i * 30 + 90})"><path d="M0 -9 C5 -4 5 4 0 10 C-5 4 -5 -4 0 -9Z" fill="${lit ? PAL.gold2 : '#7d6a44'}" stroke="${INK}" stroke-width="1.1" ${lit ? 'class="feather-lit"' : 'opacity=".55"'}/><path d="M0 -8 V9" stroke="${INK}" stroke-width=".7"/></g>`;
  }
  return `<svg class="tower" viewBox="0 0 200 260" width="${size}" height="${size * 1.3}" aria-label="Ghanta Ghar with ${feathers} of 12 feathers lit">
    ${f}
    <g stroke="${INK}" stroke-width="2">
      <path d="M78 250 V120 H122 V250 Z" fill="#e3b77a"/>
      <path d="M70 250 H130 V240 H70Z" fill="#c99a5a"/>
      <path d="M84 250 V214 C84 204 116 204 116 214 V250Z" fill="#6d1624"/>
      <path d="M72 120 H128 L122 110 H78Z" fill="#c99a5a"/>
      <circle cx="100" cy="92" r="22" fill="#fbf3e1"/><circle cx="100" cy="92" r="17" fill="none" stroke-width="1"/>
      <path d="M100 92 V80 M100 92 L108 96" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M76 70 H124 V114 H76Z" fill="none"/>
      <path d="M74 70 C74 48 126 48 126 70Z" fill="#d9a52b"/>
      <path d="M96 48 C96 38 104 38 104 48Z" fill="#d9a52b"/><path d="M100 38 V30" />
      <path d="M86 140 C86 132 96 132 96 140 V160 H86Z M104 140 C104 132 114 132 114 140 V160 H104Z" fill="#24438f"/>
      <path d="M86 176 C86 168 96 168 96 176 V192 H86Z M104 176 C104 168 114 168 114 176 V192 H104Z" fill="#24438f"/>
    </g>
    <g stroke="${PAL.gold2}" stroke-width="1" fill="none" opacity=".9"><path d="M60 120 Q100 135 140 120"/></g>
    <g fill="${PAL.gold2}">${[66, 80, 94, 108, 122, 136].map((x, i) => `<circle class="led" style="animation-delay:${i * 0.2}s" cx="${x - 2}" cy="${120 + Math.sin((x - 60) / 80 * Math.PI) * 10}" r="2"/>`).join('')}</g>
    <g transform="translate(70 0)">${bird(60, mood === 'silent' ? 'silent' : mood === 'sing' ? 'sing' : 'hum')}</g>
  </svg>`;
}

// ---------- Skyline / key art ----------
export function skyline(cls = '', sky = true) {
  return `<svg class="skyline ${cls}" viewBox="0 0 400 240" preserveAspectRatio="${sky ? 'xMidYMax slice' : 'xMidYMax meet'}" aria-hidden="true">
    <defs>
      <linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2a5c"/><stop offset=".45" stop-color="#8c3b5a"/><stop offset=".75" stop-color="#e2823a"/><stop offset="1" stop-color="#f5c06a"/></linearGradient>
      <pattern id="jaali" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M3 0 L6 3 L3 6 L0 3Z" fill="none" stroke="#2b1a10" stroke-width=".6" opacity=".5"/></pattern>
    </defs>
    ${sky ? '<rect width="400" height="240" fill="url(#dusk)"/>' : ''}
    <circle cx="300" cy="150" r="34" fill="#f8d57e" opacity=".85"/>
    <g class="kites"><path class="kite k1" d="M70 50 l8 -10 l8 10 l-8 10Z" fill="#e0801c" stroke="#2b1a10" stroke-width="1"/><path class="kite k2" d="M330 40 l6 -8 l6 8 l-6 8Z" fill="#24438f" stroke="#2b1a10" stroke-width="1"/><path class="kite k3" d="M250 70 l5 -7 l5 7 l-5 7Z" fill="#9b2226" stroke="#2b1a10" stroke-width="1"/></g>
    <path d="M0 190 Q100 165 200 182 T400 176 V240 H0Z" fill="#c98a4b" opacity=".6"/>
    <!-- Rajasthani haveli, left -->
    <g stroke="#2b1a10" stroke-width="1.6">
      <path d="M0 240 V120 H24 V104 H64 V120 H96 V240Z" fill="#d79a55"/>
      <path d="M8 140 h20 v18 h-20z M40 132 h20 v26 h-20z M70 140 h18 v18 h-18z" fill="#6d1624"/>
      <path d="M36 128 C36 118 64 118 64 128 Z" fill="#b3762f"/><path d="M34 158 h32 v5 h-32z" fill="#b3762f"/>
      <path d="M40 132 h20 v26 h-20z" fill="url(#jaali)"/>
      <path d="M8 180 h18 v22 h-18z M70 180 h18 v22 h-18z" fill="#24438f"/>
      <path d="M34 240 V196 C34 184 62 184 62 196 V240Z" fill="#3a1f12"/>
    </g>
    <!-- Awadhi arches, right -->
    <g stroke="#2b1a10" stroke-width="1.6">
      <path d="M290 240 V130 H400 V240Z" fill="#efe0c4"/>
      <path d="M296 130 C296 112 316 104 326 96 C336 104 356 112 356 130Z" fill="#efe0c4"/>
      <circle cx="326" cy="92" r="4" fill="#d9a52b"/>
      <path d="M304 240 V186 C304 170 328 160 328 160 C328 160 352 170 352 186 V240Z" fill="#7a5a3a"/>
      <path d="M362 240 V196 C362 186 380 178 380 178 C380 178 398 186 398 196 V240Z" fill="#7a5a3a"/>
      <path d="M300 150 h100" stroke-dasharray="3 3"/>
      <path d="M366 140 c0-6 12-6 12 0 v12 h-12z" fill="#24438f"/>
    </g>
    <!-- clock tower -->
    <g stroke="#2b1a10" stroke-width="1.6">
      <path d="M182 240 V96 H218 V240Z" fill="#e3b77a"/>
      <path d="M176 96 H224 L218 86 H182Z" fill="#c99a5a"/>
      <circle cx="200" cy="72" r="15" fill="#fbf3e1"/><path d="M200 72 V63 M200 72 L206 75" stroke-width="2"/>
      <path d="M180 56 C180 38 220 38 220 56Z" fill="#d9a52b"/>
      <path d="M190 190 V170 C190 162 210 162 210 170 V190Z" fill="#24438f"/>
    </g>
    <!-- LED string lights -->
    <path d="M96 128 Q140 150 182 120" stroke="#2b1a10" stroke-width=".8" fill="none"/><path d="M218 120 Q255 150 290 134" stroke="#2b1a10" stroke-width=".8" fill="none"/>
    <g fill="#ffe08a">${Array.from({ length: 9 }, (_, i) => { const t = (i + 1) / 10; const x = 96 + 86 * t; const y = 128 + 4 * 22 * t * (1 - t) - 8 * t; return `<circle class="led" style="animation-delay:${i * .17}s" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.8"/>`; }).join('')}
      ${Array.from({ length: 8 }, (_, i) => { const t = (i + 1) / 9; const x = 218 + 72 * t; const y = 120 + 4 * 24 * t * (1 - t) + 14 * t; return `<circle class="led" style="animation-delay:${i * .21}s" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.8"/>`; }).join('')}</g>
    <!-- tempo and e-rickshaw silhouettes -->
    <g fill="#2b1a10" opacity=".85">
      <path d="M110 232 h44 v-14 h-10 l-6 -8 h-28z"/><circle cx="118" cy="233" r="5"/><circle cx="146" cy="233" r="5"/>
      <path d="M236 232 h30 v-16 c0-4 -26-4 -30 0z"/><circle cx="242" cy="233" r="4"/><circle cx="262" cy="233" r="4"/>
    </g>
    <rect y="236" width="400" height="4" fill="#2b1a10"/>
  </svg>`;
}

// Decorative SVG: lantern for the day track
export function lantern(lit, peak, size = 18) {
  return `<svg class="lantern ${lit ? 'lit' : ''}" viewBox="0 0 20 30" width="${size}" height="${size * 1.5}" aria-hidden="true">
    <path d="M10 1 V5" stroke="${INK}" stroke-width="1.2"/>
    <path d="M5 6 H15 L17 11 C18 20 15 25 10 26 C5 25 2 20 3 11Z" fill="${lit ? '#f6c343' : '#6e5a3a'}" stroke="${INK}" stroke-width="1.3"/>
    <path d="M5 12 H15 M4.5 18 H15.5" stroke="${lit ? '#c0392b' : '#4d3d26'}" stroke-width="1.4"/>
    ${peak ? `<g fill="#e0801c" stroke="${INK}" stroke-width=".5"><circle cx="4" cy="7" r="2"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="5" r="2"/></g>` : ''}
    <path d="M8 26 L10 29 L12 26" fill="${PAL.red}"/>
  </svg>`;
}

export function seal(size = 38, text = '✓') {
  return `<svg class="seal" viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true">
    <path d="M20 2 C26 3 30 2 33 7 C38 10 37 15 38 20 C37 26 39 30 34 34 C30 38 25 37 20 38 C14 37 10 39 6 34 C2 30 3 25 2 20 C3 14 1 10 6 6 C10 2 15 3 20 2Z" fill="#a4161a" stroke="#5c0b0e" stroke-width="1.2"/>
    <circle cx="20" cy="20" r="12" fill="none" stroke="#f2b8a0" stroke-width="1" stroke-dasharray="2 2"/>
    <text x="20" y="25.5" text-anchor="middle" font-family="Yatra One" font-size="15" fill="#fde7d6">${text}</text></svg>`;
}

// Kathputli (puppet) curtain stage pieces
export function curtainSVG(side) {
  return `<svg viewBox="0 0 100 300" preserveAspectRatio="none" class="curtain-svg ${side}" aria-hidden="true">
    <defs><linearGradient id="cur${side}" x1="0" x2="1"><stop offset="0" stop-color="#7a1020"/><stop offset=".5" stop-color="#b0192f"/><stop offset="1" stop-color="#6a0d1b"/></linearGradient></defs>
    <rect width="100" height="300" fill="url(#cur${side})"/>
    ${[12, 30, 50, 70, 88].map((x) => `<path d="M${x} 0 V300" stroke="#4a0812" stroke-width="3" opacity=".5"/>`).join('')}
    <path d="M0 290 ${Array.from({ length: 10 }, (_, i) => `q5 10 10 0`).join(' ')}" stroke="#d9a52b" stroke-width="4" fill="none"/>
  </svg>`;
}

// ---------- Painted pieces (images from the game's own art) ----------
const IMG = 'img/';
// A painted bust in a gilt medallion. Signature kept from the SVG version.
export function avatarSVG(a, size = 64, opts = {}) {
  if (!a) return '';
  const ring = opts.ring || '';
  return `<span class="medal${opts.cls ? ' ' + opts.cls : ''}" style="--s:${size}px${ring ? `;--ring:${ring}` : ''}"><img src="${IMG}cast/${a.id}.webp" alt="" width="${size}" height="${size}" loading="lazy" decoding="async" draggable="false"></span>`;
}
// The role's card-back motif as a round medallion: sheaf, bazaar arch, purse, scales.
export function emblem(role, size = 28) {
  return `<span class="emb" style="--s:${size}px"><img src="${IMG}emblem/${role}.webp" alt="" width="${size}" height="${size}" decoding="async" draggable="false"></span>`;
}
export function produce(c, size = 30) {
  return `<img class="produce" src="${IMG}produce/${c}.webp" alt="" width="${size}" height="${size}" decoding="async" draggable="false">`;
}
export function cardBack(role, cls = '') { return `<img class="cardback ${cls}" src="${IMG}cards/${role}.webp" alt="" decoding="async" draggable="false">`; }
export function stone(name, size = 56) { return `<img class="stone" src="${IMG}sym/${name}.webp" alt="" width="${size}" height="${size}" decoding="async" draggable="false">`; }
export function uiIcon(name, size = 28) { return `<img class="uic" src="${IMG}ui/${name}.webp" alt="" width="${size}" height="${size}" decoding="async" draggable="false">`; }
export function towerImg(h = 180) { return `<img class="tower-img" src="${IMG}tower.webp" alt="The Ghanta Ghar" height="${h}" decoding="async" draggable="false">`; }

// Each road space gets the carved symbol that says what it does.
export const SPACE_STONE = {
  seed: 'seed', inputs: 'cost', certified: 'scales', shade: 'cold', plot: 'crates', truck: 'cost', yard: 'crates', portfolio2: 'seed',
  pass: 'cost', cold1: 'cold', cold2: 'cold', freshg: 'scales', shed1: 'crates', shed2: 'crates', stall2: 'crowd', loyalty: 'deal',
  ration: 'crates', fridge: 'cold', weekly: 'crates', family: 'deal', watcher: 'eye', round2: 'cost', tester: 'scales', festival: 'lanterns',
  vigil: 'eye', gcold: 'cold', gext: 'crates', gcounter: 'deal', roads: 'cost', sheds: 'crowd', pcold: 'cold', lab: 'eye',
};

// Where each trade's road runs on the painted board, as % of the board image. Six stops: start, entry, three spaces, final.
export const BOARD_PATH = {
  K: [[19.9, 34.9], [31.8, 42.6], [32.5, 50.2], [40.1, 59.4], [53.5, 63.5], [65.4, 57.4]],
  D: [[31.8, 61.3], [36.8, 64.3], [44.8, 68.3], [53.1, 69.6], [69.0, 54.9], [72.3, 46.6]],
  G: [[32.5, 69.6], [45.2, 75.1], [54.6, 75.4], [67.2, 70.8], [73.3, 72.5], [75.9, 66.2]],
  M: [[21.7, 40.8], [27.5, 47.2], [24.9, 55.4], [33.2, 75.0], [48.4, 82.1], [66.5, 77.8]],
};

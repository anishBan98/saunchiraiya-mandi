// Layout audit (needs playwright-core and Chrome; dev server on :3000). node scripts/audit.mjs W H
// node audit.mjs W H : walk the story, the hub and practice games for every role, flag text outside its box.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [W, H] = process.argv.slice(2).map(Number); const TAG = `${W}x${H}`;
const BASE = process.env.BASE || 'http://localhost:3000';
const b = await chromium.launch({ executablePath: 'process.env.CHROME || '/usr/bin/google-chrome'', args: ['--no-sandbox'] });
const mob = W < 900;
const inj = fs.readFileSync(new URL('./overflow.js', import.meta.url), 'utf8');
const found = new Map(); const errors = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function check(p, where, shotName) {
  const list = await p.evaluate((w) => window.__overflow(w), where).catch(() => []);
  let fresh = 0;
  for (const x of list) { const k = x.el + '|' + x.text; if (!found.has(k)) { found.set(k, x); fresh++; } }
  if (fresh && shotName) await p.screenshot({ path: `/tmp/audit/${TAG}-${shotName}.png` });
}
async function page() {
  const c = await b.newContext({ viewport: { width: W, height: H }, isMobile: mob && W < 800, hasTouch: mob });
  const p = await c.newPage(); p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(inj); return { c, p };
}
// 1. Story
{ const { c, p } = await page(); await p.goto(BASE); await sleep(1200);
  const secs = await p.evaluate(() => [...document.querySelectorAll('.st, .st-end')].map((e) => ({ top: e.offsetTop, h: e.offsetHeight, n: e.className.split(' ')[1] || 'end', steps: +e.dataset.steps || 0 })));
  for (const s of secs) for (const q of (s.steps ? Array.from({ length: s.steps }, (_, k) => (k + .5) / s.steps) : [0.05, 0.5, 0.95])) {
    await p.evaluate((y) => scrollTo(0, y), Math.round(s.top + q * Math.max(0, s.h - H))); await sleep(s.steps ? 1100 : 600);
    await check(p, `story ${s.n} ${q.toFixed(2)}`, `story-${s.n}-${q.toFixed(2)}`);
  }
  // hub, create, join, codex
  await p.evaluate(() => scrollTo(0, 0)); await p.click('[data-act=goPlay] >> nth=0'); await sleep(900); await check(p, 'hub', 'hub');
  await p.click('.door-make'); await sleep(500); await check(p, 'create', 'create'); await p.click('[data-act=home], .back, [data-act=goPlay]').catch(() => {}); await sleep(400);
  await p.goto(BASE + '/?join=ABCD'); await sleep(1200); await check(p, 'join', 'join');
  await p.goto(BASE); await sleep(800); await p.click('[data-act=codex] >> nth=0'); await sleep(600);
  for (let i = 0; i < 8; i++) { await check(p, 'codex ' + i, 'codex' + i); const nx = p.locator('.codex-nav .btn.gold'); if (!(await nx.count())) break; await nx.click().catch(() => {}); await sleep(350); }
  await c.close(); }
// 2. Practice games, until every role is covered
const roles = new Set();
for (let g = 0; g < 12 && roles.size < 4; g++) {
  const { c, p } = await page(); await p.goto(BASE); await sleep(900);
  await p.click('[data-act=goPlay] >> nth=0'); await sleep(500); await p.click('[data-act=goPractice]'); await sleep(300);
  await p.fill('[data-bind=nick]', 'Gulnazbano'); await p.click('[data-act=setCreate][data-k=days][data-v="3"]'); await p.click('[data-act=setCreate][data-k=pace][data-v=brisk]');
  await p.click('[data-act=create]'); await sleep(600); await check(p, 'lobby', 'lobby');
  await p.waitForSelector('[data-stage]', { timeout: 30000 }); await sleep(2800);
  const r = await p.evaluate(() => document.querySelector('[data-role]')?.dataset.role);
  if (roles.has(r)) { await c.close(); continue; } roles.add(r);
  await check(p, `${r} reveal`, `${r}-reveal`); await p.click('[data-act=ready]').catch(() => {});
  let last = ''; const t0 = Date.now(); let tabs = 0;
  while (Date.now() - t0 < 6 * 60e3) {
    if (await p.locator('.samachar').count()) { await sleep(1500); await check(p, `${r} report`, `${r}-report`); break; }
    const ph = ((await p.locator('.tb-phase .ph').textContent().catch(() => '')) || '').trim();
    const day = ((await p.locator('.tb-day b').textContent().catch(() => '')) || '').trim();
    if (ph && day + ph !== last) {
      last = day + ph; await sleep(2600);
      // make the forms show their fuller states
      const st = p.locator('.content [data-step][data-d="1"]'); const n = await st.count(); for (let i = 0; i < Math.min(n, 4); i++) await st.nth(i).click().catch(() => {});
      await sleep(300); const nm = `${r}-d${day}-${ph.replace(/\W/g, '')}`; await check(p, `${r} day${day} ${ph}`, nm);
      if (tabs < 2) { tabs++; for (const t of ['board', 'khabar', 'mine']) { await p.click(`[data-act=tab][data-v=${t}]`).catch(() => {}); await sleep(600); await check(p, `${r} tab ${t} ${ph}`, `${nm}-${t}`); } await p.click('[data-act=tab][data-v=mandi]').catch(() => {}); await sleep(300);
        if (tabs === 1) { await p.click('.coach-q').catch(() => {}); await sleep(500); await check(p, `${r} guide`, `${r}-guide`); await p.click('.codex .x').catch(() => {}); await sleep(300); } }
    }
    const rd = p.locator('[data-act=ready][data-v="1"]'); if (await rd.count()) { await rd.first().click().catch(() => {}); await sleep(200); const again = p.locator('[data-act=ready][data-v="1"]'); if (await again.count()) await again.first().click().catch(() => {}); }
    await sleep(700);
  }
  await c.close();
}
const rows = [...found.values()];
fs.writeFileSync(`/tmp/audit/${TAG}.json`, JSON.stringify(rows, null, 1));
console.log(TAG, 'roles', [...roles].join(''), 'issues', rows.length, 'errors', errors.length ? [...new Set(errors)].slice(0, 5) : 'none');
for (const x of rows) console.log(' ', x.why.padEnd(11), x.where.padEnd(26), x.el.slice(0, 30).padEnd(30), '|', x.text.padEnd(26), '|', x.box);
await b.close();

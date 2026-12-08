// Injected into the page: lists text that runs outside the box it sits in.
window.__overflow = function (where) {
  const out = [];
  const vis = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false; } return true; };
  const isBox = (e) => { const cs = getComputedStyle(e); if (cs.overflow !== 'visible' && e !== document.documentElement) return true; const bw = parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth); const bg = cs.backgroundImage !== 'none' || (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent'); return (bw > 0 || bg) && !['HTML', 'BODY'].includes(e.tagName) && !e.classList.contains('st-pin') && !e.classList.contains('screen'); };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => n.nodeValue.trim().length > 1 ? 1 : 2 });
  const seen = new Set();
  for (let n; (n = walker.nextNode());) {
    const el = n.parentElement; if (!el || seen.has(el) || !vis(el)) continue;
    if (el.closest('svg, script, style, [aria-hidden=true], .toast, #toast, .st-line, .h-circler')) continue;
    const r = document.createRange(); r.selectNodeContents(n); const rects = [...r.getClientRects()].filter((x) => x.width > 1);
    if (!rects.length) continue;
    let box = el; while (box && box !== document.body && !isBox(box)) box = box.parentElement;
    if (!box || box === document.body) continue;
    const b = box.getBoundingClientRect(); if (b.width < 4) continue;
    const t = 2;
    const bcs = getComputedStyle(box);
    if (bcs.textOverflow === 'ellipsis') { if (box.scrollWidth > box.clientWidth + 1) { seen.add(el); out.push({ where, text: n.nodeValue.trim().slice(0, 40), el: el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0], box: 'ellipsis', why: 'truncated' }); } continue; } const clipsY = ['hidden', 'clip'].includes(bcs.overflowY); const scrollsX = ['auto', 'scroll'].includes(bcs.overflowX);
    const bad = !scrollsX && rects.find((x) => x.left < b.left - t || x.right > b.right + t || (clipsY && (x.top < b.top - t || x.bottom > b.bottom + t)));
    const vw = rects.find((x) => (x.right > innerWidth + 1 || x.left < -1) && x.bottom > 0 && x.top < innerHeight);
    if (bad || vw) { seen.add(el); out.push({ where, text: n.nodeValue.trim().slice(0, 40), el: el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').slice(0, 2).join('.') : ''), box: box.tagName.toLowerCase() + '.' + String(box.className).split(' ').slice(0, 2).join('.') + ` [${Math.round(b.left)}-${Math.round(b.right)}] text [${Math.round(rects[0].left)}-${Math.round(Math.max(...rects.map((x) => x.right)))}]`, why: vw ? 'off-screen' : 'outside box' }); }
  }
  return out;
};

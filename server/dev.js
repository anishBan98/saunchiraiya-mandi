// Local server: serves public/ and the same /api/game handler Vercel runs, with an in-memory store.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import handler from '../api/game.js';

const PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const PORT = +process.env.PORT || 3000;

http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  if (url === '/api/game') {
    let data = '';
    req.on('data', (c) => { data += c; });
    req.on('end', () => {
      const shim = { statusCode: 200, setHeader: (k, v) => res.setHeader(k, v), status(c) { this.statusCode = c; return this; }, json(o) { res.writeHead(this.statusCode, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); } };
      let body = {}; try { body = JSON.parse(data || '{}'); } catch {}
      handler({ method: req.method, body }, shim);
    });
    return;
  }
  let p = decodeURIComponent(url);
  const j = p.match(/^\/join\/([A-Za-z0-9]{4})\/?$/);
  if (j) { res.writeHead(302, { Location: '/?join=' + j[1].toUpperCase() }); return res.end(); }
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(PUB, p));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
}).listen(PORT, () => console.log(`Saunchiraiya Mandi (dev) on http://localhost:${PORT}`));

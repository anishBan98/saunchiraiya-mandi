// Vercel serverless entry: POST /api/game with a JSON body { op, code, token, client, ... }.
import { handle, GameError } from '../lib/rooms.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ t: 'error', msg: 'POST only' }); return; }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    res.status(200).json(await handle(body));
  } catch (e) {
    if (e instanceof GameError) res.status(200).json({ t: 'error', msg: e.message });
    else { console.error(e); res.status(500).json({ t: 'error', msg: 'The mandi server stumbled. Try again in a moment.' }); }
  }
}

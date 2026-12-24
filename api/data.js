import { applyOp, seed, view } from './_logic.js';

// Demo state lives in this serverless instance's memory. There is no external storage, so the public
// demo can never be blocked by a storage quota. Every instance starts from the same seed and the demo
// resets every 6 hours, exactly as before.
const RESET_MS = 6 * 60 * 60 * 1000;

let state = null;
let startedAt = 0;

function fresh() {
  state = seed();
  startedAt = Date.now();
  return state;
}

function load() {
  if (!state || Date.now() - startedAt > RESET_MS) return fresh();
  return state;
}

function save(s) {
  state = s;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const s = load();
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
      if (!body.op || typeof body.op.type !== 'string') return res.status(400).json({ error: 'missing op' });
      try { applyOp(s, body.op); } catch (e) { return res.status(400).json({ error: e.message }); }
      save(s);
    } else if (req.method !== 'GET') return res.status(405).json({ error: 'method not allowed' });
    res.status(200).json(view(s));
  } catch (e) {
    res.status(500).json({ error: 'server error' });
  }
}

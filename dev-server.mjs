// Local dev server: static files + the same operations in memory. No Vercel account needed.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { applyOp, seed, view } from './api/_logic.js';
let state = seed();
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/api/data') {
    let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
      res.setHeader('content-type', 'application/json');
      try { if (req.method === 'POST') applyOp(state, JSON.parse(b).op); res.end(JSON.stringify(view(state))); }
      catch (e) { res.statusCode = 400; res.end(JSON.stringify({ error: e.message })); }
    }); return;
  }
  let f = path.join('public', u.pathname === '/' ? 'index.html' : u.pathname);
  if (!f.startsWith('public') || !fs.existsSync(f)) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(res);
}).listen(3100, () => console.log('http://localhost:3100'));

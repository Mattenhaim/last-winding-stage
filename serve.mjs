import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.argv[2] || 4173);
const allowed = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/src/main.mjs', ['src/main.mjs', 'text/javascript; charset=utf-8']],
  ['/src/game-core.mjs', ['src/game-core.mjs', 'text/javascript; charset=utf-8']],
  ['/vendor/playcanvas.mjs', ['vendor/playcanvas.mjs', 'text/javascript; charset=utf-8']],
  ['/favicon.svg', ['favicon.svg', 'image/svg+xml; charset=utf-8']]
]);

if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Port must be an integer from 1024 to 65535.');
const server = http.createServer((req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; }
  const host = req.headers.host || '';
  if (!/^127\.0\.0\.1(?::\d+)?$/.test(host)) { res.writeHead(403).end('Loopback only'); return; }
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  let decoded;
  try { decoded = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end('Bad path'); return; }
  const entry = allowed.get(decoded);
  if (!entry) { res.writeHead(404, { 'Cache-Control': 'no-store' }).end('Not found'); return; }
  const [relative, type] = entry;
  const file = path.resolve(root, relative);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  let data;
  try { data = fs.readFileSync(file); } catch { res.writeHead(404).end('Missing delivery file'); return; }
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': data.length,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    'Cache-Control': 'no-store'
  });
  if (req.method === 'HEAD') res.end(); else res.end(data);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`The Last Winding is ready at http://127.0.0.1:${port}/`);
  console.log('Press Ctrl+C to stop the local server.');
});


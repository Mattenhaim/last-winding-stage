import assert from 'node:assert/strict';
import net from 'node:net';
import { spawn } from 'node:child_process';

const port = 43871;
const address = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ['serve.mjs', String(port)], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let output = '';
child.stdout.setEncoding('utf8').on('data', chunk => { output += chunk; });
child.stderr.setEncoding('utf8').on('data', chunk => { output += chunk; });
const rawRequest = (request) => new Promise((resolve, reject) => {
  const socket = net.connect(port, '127.0.0.1');
  let data = '';
  socket.setEncoding('utf8');
  socket.on('connect', () => socket.write(request));
  socket.on('data', chunk => { data += chunk; });
  socket.on('end', () => resolve(data));
  socket.on('error', reject);
});
try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`server exited before ready: ${output}`);
    try {
      const response = await fetch(`${address}/`);
      if (response.status === 200) { ready = true; break; }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, `loopback server did not become ready: ${output}`);
  const html = await (await fetch(`${address}/`)).text();
  assert.match(html, /The Last Winding/i);
  const engine = await fetch(`${address}/vendor/playcanvas.mjs`);
  assert.equal(engine.status, 200);
  assert.equal(engine.headers.get('content-type'), 'text/javascript; charset=utf-8');
  const core = await fetch(`${address}/src/game-core.mjs`);
  assert.equal(core.status, 200);
  for (const url of ['/README.md', '/src/secret.mjs', '/vendor/playcanvas-package.json', '/..%2F..%2Foutside']) {
    const response = await fetch(`${address}${url}`);
    assert.equal(response.status, 404, `unlisted route must be denied: ${url}`);
  }
  const wrongHost = await rawRequest(`GET / HTTP/1.1\r\nHost: localhost:${port}\r\nConnection: close\r\n\r\n`);
  assert.match(wrongHost.split('\r\n')[0], /403/, 'requests with a non-127.0.0.1 Host are refused');
  const wrongMethod = await fetch(`${address}/`, { method: 'POST' });
  assert.equal(wrongMethod.status, 405, 'only GET and HEAD are served');
  console.log('PASS  127.0.0.1-only server, expected static files and MIME types');
  console.log('PASS  strict path whitelist, Host restriction, and GET/HEAD-only methods');
} finally {
  if (child.exitCode === null) {
    const exited = new Promise(resolve => child.once('exit', resolve));
    child.kill();
    await exited;
  }
}


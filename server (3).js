// Hamara School Town - game server. Chalane ke liye: node server.js
// Koi npm package nahi chahiye.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const PORT = process.env.PORT || 3000, MAX = 30;
const players = new Map();   // id -> { res, state }
let changed = false;

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
  }
  if (req.method === 'GET' && url.pathname === '/events') {
    const id = (url.searchParams.get('id') || '').slice(0, 16);
    if (!id || (players.size >= MAX && !players.has(id))) { res.writeHead(403); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' });
    res.write(':ok\n\n');
    const me = { res, state: (players.get(id) || {}).state || {} };
    players.set(id, me); changed = true;
    req.on('close', () => { if (players.get(id) === me) { players.delete(id); changed = true; } });
    return;
  }
  if (req.method === 'POST' && url.pathname === '/send') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 2000) req.destroy(); });
    req.on('end', () => {
      try {
        const { id, state } = JSON.parse(body), p = players.get(id);
        if (p && state && typeof state === 'object') { p.state = state; changed = true; }
      } catch (e) {}
      res.writeHead(204); res.end();
    });
    return;
  }
  res.writeHead(404); res.end('Not found');
}).listen(PORT, '0.0.0.0', () => {
  console.log('Server chal gaya!  Is computer par:  http://localhost:' + PORT);
  for (const list of Object.values(os.networkInterfaces()))
    for (const n of list) if (n.family === 'IPv4' && !n.internal)
      console.log('Same Wi-Fi wale dost kholein:  http://' + n.address + ':' + PORT);
});

// 10 baar per second sabko sabki position bhejo
setInterval(() => {
  if (!changed) return;
  changed = false;
  const msg = 'data: ' + JSON.stringify([...players].map(([id, p]) => [id, p.state])) + '\n\n';
  for (const p of players.values()) p.res.write(msg);
}, 100);
// connection zinda rakho
setInterval(() => { for (const p of players.values()) p.res.write(':ping\n\n'); }, 20000);

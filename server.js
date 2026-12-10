const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const routes = {
  '/api/analyze': require('./api/analyze'),
  '/api/assets': require('./api/assets'),
  '/api/assistant': require('./api/assistant')
};
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml' };
const maxBody = 5 * 1024 * 1024;

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (routes[pathname]) {
    if (req.method !== 'POST') { res.writeHead(405, { 'Content-Type':'application/json' }); res.end(JSON.stringify({ error:'Use POST.' })); return; }
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > maxBody) { res.writeHead(413, { 'Content-Type':'application/json' }); res.end(JSON.stringify({ error:'Request is too large.' })); return; }
    }
    try { req.body = raw ? JSON.parse(raw) : {}; }
    catch { res.writeHead(400, { 'Content-Type':'application/json' }); res.end(JSON.stringify({ error:'Request body must be JSON.' })); return; }
    const apiResponse = {
      setHeader: res.setHeader.bind(res),
      status(code) { res.statusCode = code; return this; },
      json(payload) { if (!res.headersSent) res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(payload)); }
    };
    try { await routes[pathname](req, apiResponse); }
    catch { if (!res.headersSent) res.writeHead(500, { 'Content-Type':'application/json' }); res.end(JSON.stringify({ error:'The local API could not complete this request.' })); }
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end('Method not allowed'); return; }
  const requested = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1));
  const filename = path.resolve(root, requested);
  if (!filename.startsWith(root + path.sep) || filename.includes(path.sep + 'api' + path.sep) || filename.endsWith(path.sep + 'server.js')) { res.writeHead(404); res.end('Not found'); return; }
  fs.readFile(filename, (error, data) => {
    if (error) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type':types[path.extname(filename)] || 'application/octet-stream', 'Cache-Control':'no-store' });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});

const port = Number(process.env.PORT) || 4173;
server.listen(port, '127.0.0.1', () => {
  process.stdout.write('Reelsediti is running at http://localhost:' + port + '\n');
});


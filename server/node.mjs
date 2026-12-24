// เว็บเกมและตัวส่งต่อแบบไม่พึ่งเจ้าไหน รันบนเครื่องที่มี Node 22 ขึ้นไป:  npm i ws && PORT=8080 node server/node.mjs
// อยู่หลังตัวรับ https ต้องส่ง Host เดิมมาด้วย (ใช้ตรวจว่ามาจากหน้าเกมของเว็บเดียวกัน)
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { join, extname } from 'node:path';
import { Room, parse, peerOf, sameSite, LIMIT } from './relay.js';
const { WebSocketServer } = createRequire(import.meta.url)('ws'), ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPE = { '.webp': 'image/webp', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }, OPEN = /^\/(index\.html|assets\/[\w-]+\.(js|webp)|(js|vendor)\/[\w.-]+\.js)$/;

export function serve({ port = 0, root = ROOT, host } = {}) {
  const rooms = new Map(), wss = new WebSocketServer({ noServer: true, maxPayload: LIMIT.bytes * 4, perMessageDeflate: false });
  const web = http.createServer(async (q, s) => {
    const path = q.url.split(/[?#]/)[0].replace(/^\/$/, '/index.html'); if (path === '/room') return s.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' }).end('relay');
    const body = OPEN.test(path) && await readFile(join(root, path)).catch(() => null); if (!body) return s.writeHead(404).end(); s.writeHead(200, { 'content-type': TYPE[extname(path)], 'cache-control': 'no-cache' }).end(body);
  });
  web.on('upgrade', async (q, sock, head) => {
    const at = parse(q.url); sock.on('error', () => {}); if (!at || !sameSite(q.headers.origin, q.headers.host)) return sock.end('HTTP/1.1 403 Forbidden\r\n\r\n'); const peer = await peerOf(at.key); sock.setNoDelay(true);
    wss.handleUpgrade(q, sock, head, s => {
      let r = rooms.get(at.name); if (!r) { const ids = new Map(); rooms.set(at.name, r = new Room({ socks: () => ids.keys(), id: x => ids.get(x) || '', mark: (x, id) => { if (id || ids.has(x)) ids.set(x, id); } })); r.ids = ids; }
      s.on('message', (d, binary) => r.hear(s, binary ? null : d.toString())); s.on('error', () => {});
      s.on('close', code => { r.leave(s, code); r.ids.delete(s); if (!r.ids.size && rooms.get(at.name) === r) rooms.delete(at.name); }); r.ids.set(s, ''); r.enter(s, peer);
    });
  });
  return new Promise(ok => web.listen(port, host, () => ok({ port: web.address().port, rooms, stop: () => new Promise(done => { for (const c of wss.clients) c.terminate(); web.close(done); web.closeAllConnections(); }) })));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log('เปิดที่ http://localhost:' + (await serve({ port: +process.env.PORT || 8080 })).port);

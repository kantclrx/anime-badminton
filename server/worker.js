// เว็บเกมบน Cloudflare: ไฟล์เกมเสิร์ฟเองโดยไม่ผ่านโค้ดนี้ ที่ผ่านคือ /room เท่านั้น หนึ่งห้อง = หนึ่ง Durable Object
import { DurableObject } from 'cloudflare:workers';
import { Room, parse, peerOf, sameSite, CODE, PING, PONG } from './relay.js';
const shut = code => { const [a, b] = Object.values(new WebSocketPair()); b.accept(); b.close(code, ''); return new Response(null, { status: 101, webSocket: a }); };

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); const ids = new WeakMap();
    // ห้องที่มีแต่คนรอจะหลับและลืมทุกอย่าง ชื่อจึงฝากไว้กับท่อ และการวัดว่าท่อยังดีอยู่ตอบให้โดยไม่ต้องปลุก
    this.room = new Room({ socks: () => ctx.getWebSockets(), id: s => { if (!ids.has(s)) ids.set(s, s.deserializeAttachment() || ''); return ids.get(s); }, mark: (s, id) => { ids.set(s, id); try { s.serializeAttachment(id); } catch { /* ท่อปิดแล้ว */ } } });
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
  }
  async fetch(q) {
    const at = parse(q.url); if (!at) return shut(CODE.bad); const peer = await peerOf(at.key), [a, b] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(b); this.room.enter(b, peer); return new Response(null, { status: 101, webSocket: a });
  }
  webSocketMessage(s, data) { this.room.hear(s, data); }
  webSocketClose(s, code) { this.room.leave(s, code); }
  webSocketError(s) { this.room.leave(s, 1006); }
}

export default {
  async fetch(q, env) {
    const u = new URL(q.url); if (u.pathname === '/room') return new Response('relay', { headers: { 'cache-control': 'no-store' } });
    const at = parse(q.url); if (!at) return new Response('Not found', { status: 404 });
    if (q.headers.get('upgrade')?.toLowerCase() !== 'websocket') return new Response('', { status: 426 });
    if (!sameSite(q.headers.get('origin'), u.host)) return new Response('', { status: 403 });
    try { return await env.ROOMS.get(env.ROOMS.idFromName(at.name), { locationHint: 'apac-se' }).fetch(q); }
    catch (e) { return shut(/free tier|exceeded/i.test(e?.message) ? CODE.limit : CODE.down); } // บอกเหตุผลเป็นรหัสปิด เพราะเบราว์เซอร์ไม่ให้หน้าเว็บเห็นเลข HTTP ของ WebSocket
  },
};

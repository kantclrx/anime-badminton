// ตัวส่งต่อข้อความในห้องหนึ่งห้อง ไม่รู้จักเกม ไม่อ่านเนื้อใน ไม่เก็บอะไรไว้เลย
// ไฟล์นี้ไม่ผูกกับผู้ให้บริการเจ้าไหน: worker.js (Cloudflare) และ node.mjs (เครื่องไหนก็ได้) ใช้ร่วมกัน
// ข้อความที่ส่งถึงเครื่องเล่น:  H{ข้อมูลตอนเข้า}  +คนเข้า  -คนออก  ~คนหลุด  =คน{สถานะล่าสุด}
export const NAME = /^[a-z2-9]{10}$/, KEY = /^[\w-]{16,40}$/;
export const LIMIT = { bytes: 4096, people: 12, rate: 40, burst: 200, waste: 400 };
export const CODE = { left: 4000, twin: 4001, bad: 4002, full: 4003, fast: 4008, down: 4013, limit: 4029 };
export const PING = 'p', PONG = 'o';

const url = (u, name) => { try { return new URL(u)[name]; } catch { return ''; } };
// เบราว์เซอร์บอกที่มาของหน้าเว็บเสมอ รับเฉพาะหน้าเกมของเว็บเดียวกัน (กันเว็บอื่นมาเกาะ ไม่ได้กันโปรแกรมที่ปลอมหัวเอง)
export const sameSite = (origin, host) => !!host && url(origin, 'host') === host;
export function parse(address) { const u = new URL(address, 'http://x'), m = u.pathname.match(/^\/room\/([^/]+)$/), key = u.searchParams.get('k') || ''; return m && NAME.test(m[1]) && KEY.test(key) ? { name: m[1], key } : null; }
// ชื่อที่คนอื่นเห็นคือผลย่อยของกุญแจลับ กลับมาด้วยกุญแจเดิมจึงได้ชื่อเดิม แต่คนอื่นสวมรอยไม่ได้
export async function peerOf(key) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))); return [...h.slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join(''); }
const size = t => t.length * 3 <= LIMIT.bytes ? 0 : new TextEncoder().encode(t).length;

export class Room {
  // socks() = ท่อที่ยังต่ออยู่ทั้งหมด   id(ท่อ) = ชื่อเจ้าของ หรือว่างถ้าเลิกใช้แล้ว   mark(ท่อ, ชื่อ) = จำชื่อไว้กับท่อ
  constructor({ socks, id, mark, now = () => Date.now() }) { Object.assign(this, { socks, id, mark, now, use: new WeakMap() }); }
  others(peer) { return [...this.socks()].filter(s => { const o = this.id(s); return o && o !== peer; }); }
  send(s, text) { try { if (!(s.bufferedAmount > 65536)) s.send(text); } catch { /* ท่อกำลังปิด เดี๋ยวมีคนมาบอกเอง */ } }
  shut(s, code) { this.mark(s, ''); try { s.close(code, ''); } catch { /* ปิดไปแล้ว */ } }
  tell(peer, text) { for (const s of this.others(peer)) this.send(s, text); }
  enter(s, peer) {
    const here = new Set(this.others(peer).map(this.id)); if (here.size >= LIMIT.people) return this.shut(s, CODE.full);
    for (const old of [...this.socks()]) if (old !== s && this.id(old) === peer) this.shut(old, CODE.twin); // เครื่องเดิมต่อใหม่ ท่อเก่าทิ้งได้
    this.mark(s, peer); this.send(s, 'H' + JSON.stringify({ me: peer, here: [...here] })); this.tell(peer, '+' + peer);
  }
  hear(s, data) {
    const peer = this.id(s); if (!peer) return; if (data === PING) return this.send(s, PONG);
    // ถังโควตา: เต็มที่ 200 เพราะเน็ตที่ค้างแล้วหายจะส่งของที่ค้างมาทีเดียวเป็นก้อน เกินแล้วทิ้ง เกินมากๆ เชิญออก
    const t = this.now(), u = this.use.get(s) || { n: LIMIT.burst, t, bad: 0 }; u.n = Math.min(LIMIT.burst, u.n + (t - u.t) / 1000 * LIMIT.rate); u.t = t; this.use.set(s, u);
    if (u.n < 1) { if (++u.bad > LIMIT.waste) this.leave(s, 1000, CODE.fast); return; } u.n--;
    if (typeof data !== 'string' || size(data) > LIMIT.bytes) return this.leave(s, 1000, CODE.bad);
    this.tell(peer, '=' + peer + data);
  }
  // ปิดหน้าหรือกดออกเอง (1000 1001 4000) ต่างจากเน็ตหลุด ฝั่งเพื่อนจะได้รู้ว่าควรรอไหม
  leave(s, code, shut = 0) { const peer = this.id(s); if (shut) this.shut(s, shut); else this.mark(s, ''); if (peer) this.tell(peer, ([1000, 1001, CODE.left].includes(code) ? '-' : '~') + peer); }
}

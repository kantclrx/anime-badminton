// ห้องบนเว็บของเราเอง: หน้าตาเหมือน claude.use('room') เฉพาะส่วนที่เกมใช้ แต่วิ่งผ่านตัวส่งต่อใน server/
// ส่งสถานะทั้งก้อนทุกครั้ง อันใหม่ทับอันเก่า ต่อใหม่เมื่อไรก็ส่งซ้ำได้เลย ตัวส่งต่อไม่ต้องจำอะไร
const GAP = 1000 / 30, IDLE = 500, HOLD = 180000, WHY = { 4001: 'twin', 4002: 'bad', 4003: 'crowd', 4029: 'limit' }, LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';
const random = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => LETTERS[b & 31]).join('');
export const newName = () => random(10), NAME = /^[a-z2-9]{10}$/;
const keep = (box, k) => { try { let v = globalThis[box].getItem(k); if (!/^[a-z2-9]{24}$/.test(v || '')) globalThis[box].setItem(k, v = random(24)); return v; } catch { return random(24); } };

export function webRoom({ base = location.origin, key, tag, open = u => new WebSocket(u), ask = u => fetch(u, { cache: 'no-store' }), now = () => performance.now(), later = (f, ms) => setTimeout(f, ms) } = {}) {
  // กุญแจอยู่กับแท็บ โหลดหน้าใหม่จึงยังเป็นคนเดิม   tag บอกแค่ว่าเบราว์เซอร์เดียวกัน เพื่อนกดลิงก์ซ้ำจะได้ไม่โดนนับเป็นคนที่สาม
  key ||= keep('sessionStorage', 'bd-key'); tag ||= keep('localStorage', 'bd-tag'); const all = new Set();
  const make = (name, ok, no) => {
    let mine = Object.freeze({ b: tag }), me = '', sock = null, live = true, up = false, joined = false, born = now(), tries = 0, heard = 0, asked = 0, limit = 0, beatAt = now(), sentAt = -1e9, dueAt = Infinity, toldAt = -1e9, telling = false, snap = Object.freeze([]);
    const others = new Map(), subs = new Set(), wires = new Set(), stats = { out: 0, in: 0, outB: 0, inB: 0, dials: 0 }, side = { by: null, isMe: true, kind: 'viewer', guest: false };
    const build = () => { snap = Object.freeze([{ ...side, peer: me, sameTab: true, presence: mine, updatedAt: now() }, ...[...others].filter(([, o]) => o.presence).map(([peer, o]) => ({ ...side, isMe: false, peer, sameTab: false, presence: o.presence, updatedAt: o.at }))]); };
    // ข้อความที่ค้างมาเป็นก้อนรวมบอกทีเดียว ตัวแรกบอกทันที ไม่รอรอบวาดภาพ
    const tell = () => { build(); if (telling) return; const go = () => { telling = false; toldAt = now(); if (live) for (const [f] of [...subs]) f({ peers: snap }); }; if (now() - toldAt > 8) { telling = true; go(); } else { telling = true; later(go, 8); } };
    const line = on => { if (up === on) return; up = on; for (const [f] of [...wires]) f(on); };
    const write = t => { if (!up) return false; try { sock.send(t); return true; } catch { return false; } };
    // ไม่มีใครอยู่ก็ไม่ส่ง เพื่อนเงียบไปก็ส่งห่างลง จะได้ไม่กินโควตาฟรี
    const pace = () => { for (const o of others.values()) if (!o.lost && now() - o.heard < 3000) return GAP; return IDLE; };
    const flush = () => {
      if (!live || !up || ![...others.values()].some(o => !o.lost)) return; if (sock.bufferedAmount > 1500) return plan(15); // ของเก่ายังไม่ออกจากเครื่อง รอแล้วส่งอันล่าสุดอันเดียว
      const t = JSON.stringify(mine); if (write(t)) { sentAt = now(); stats.out++; stats.outB += t.length; }
    };
    const plan = (wait = Math.max(0, sentAt + pace() - now())) => { const at = now() + wait; if (dueAt <= at) return; dueAt = at; later(() => { if (dueAt === at) { dueAt = Infinity; flush(); } }, wait); };
    const soon = () => { dueAt = Infinity; flush(); };
    const die = why => { if (!live) return; quit(); const e = Object.assign(new Error(why), { code: why }); if (!joined) no(e); else for (const [, bad] of [...subs, ...wires]) bad?.(e); };
    const quit = (code = 4000) => { live = false; all.delete(api); const s = sock; sock = null; up = false; try { s?.close(code); } catch { /* ปิดไปแล้ว */ } };
    const dial = () => {
      if (!live) return; stats.dials++; heard = now(); asked = 0; let s, met = false; try { s = sock = open(`${base.replace(/^http/, 'ws')}/room/${name}?k=${key}`); } catch { return redial(); }
      s.onmessage = e => { if (s !== sock || typeof e.data !== 'string') return; heard = now(); asked = 0; met = true; stats.in++; stats.inB += e.data.length; hear(e.data); };
      s.onclose = e => { if (s !== sock) return; sock = null; line(false); if (WHY[e.code]) return die(WHY[e.code]); if (!met) ask(base + '/room').then(r => { if (r.status === 429) die('limit'); }).catch(() => {}); redial(); }; s.onerror = () => {};
      later(() => { if (s === sock && !met) hang(); }, 6000);
    };
    // ท่อเงียบผิดปกติ: ทิ้งแล้วต่อใหม่เลย ไม่รอให้ระบบบอกว่าขาด ซึ่งตอนสลับ Wi-Fi อาจนานเป็นนาที
    const hang = () => { const s = sock; sock = null; try { s?.close(4000 + 5); } catch { /* ปิดไปแล้ว */ } line(false); redial(0); };
    const redial = (wait = [150, 400, 1000, 2000][tries] ?? 4000) => { if (!joined && now() - born > 12000) return die('down'); tries++; const n = ++limit; later(() => { if (n === limit && !sock) dial(); }, wait * (.8 + Math.random() * .4)); };
    const probe = ms => { if (!live) return; if (!sock) { tries = 0; return redial(0); } if (up) { asked = now() + ms; write('p'); } };
    const hear = text => {
      const k = text[0], id = text.slice(1, 17), o = others.get(id), t = now();
      if (k === 'H') {
        let h; try { h = JSON.parse(text.slice(1)); } catch { return; } me = h.me; tries = 0; const here = new Set(h.here);
        for (const [p, x] of others) if (!here.has(p)) x.lost ||= t; for (const p of here) { const x = others.get(p); if (x) { x.lost = 0; x.heard = t; } else others.set(p, { presence: null, at: t, heard: t, lost: 0 }); }
        line(true); soon(); tell(); if (!joined) { joined = true; ok(api); } return;
      }
      if (k === '+') { if (o) { o.lost = 0; o.heard = t; } else others.set(id, { presence: null, at: t, heard: t, lost: 0 }); return soon(); } // คนมาใหม่ยังไม่รู้จักเรา
      if (k === '-') { if (others.delete(id)) tell(); return; } if (k === '~') { if (o) o.lost = t; return; }
      if (k !== '=') return; let p; try { p = JSON.parse(text.slice(17)); } catch { return; } if (!p || typeof p !== 'object' || Array.isArray(p)) return;
      const slow = o && (o.lost || t - o.heard > 3000); others.set(id, { presence: Object.freeze(p), at: t, heard: t, lost: 0 }); if (slow && dueAt < Infinity) soon(); tell();
    };
    const beat = () => {
      if (!live) return; const t = now(), slept = t - beatAt > 4000; beatAt = t; later(beat, 500); if (slept) return probe(2500); if (!up) return;
      if (asked) { if (t > asked) hang(); } else if (t - heard > (pace() === GAP ? 1000 : others.size ? 5000 : 15000)) probe(2000); // กำลังสู้อยู่แล้วเงียบเกินวินาที ถามเลยว่าท่อยังอยู่ไหม
      for (const [p, o] of others) if (o.lost && t - o.lost > HOLD) { others.delete(p); tell(); }
    };
    const api = {
      name, stats, probe, quit, connected: () => up, peers: () => snap,
      presence(patch) {
        const no = why => Promise.reject(Object.assign(new Error(why), { code: 'invalid_argument' })); if (!live) return no('left'); const next = { ...mine, ...JSON.parse(JSON.stringify(patch)) }; for (const k in next) if (next[k] === null) delete next[k];
        if (new TextEncoder().encode(JSON.stringify(next)).length > 4096) return no('too big'); mine = Object.freeze(next); build(); plan(); return Promise.resolve();
      },
      onPeers(f, bad) { const x = [f, bad]; subs.add(x); later(() => live && subs.has(x) && f({ peers: snap }), 0); return () => subs.delete(x); },
      onConnection(f, bad) { const x = [f, bad]; wires.add(x); later(() => live && wires.has(x) && f(up), 0); return () => wires.delete(x); },
      leave() { if (live) quit(); return Promise.resolve(); }, drop() { sock?.close(4005); }, bye() { try { sock?.close(4000); } catch { /* ปิดไปแล้ว */ } },
    };
    all.add(api); build(); dial(); later(beat, 1000); return api;
  };
  if (globalThis.document) { const wake = () => { if (!document.hidden) for (const r of all) r.probe(1500); }; document.addEventListener('visibilitychange', wake); addEventListener('online', wake); addEventListener('pageshow', wake); navigator.connection?.addEventListener?.('change', wake); addEventListener('pagehide', () => { for (const r of all) r.bye(); }); }
  return { links: true, all, join: name => new Promise((ok, no) => { if (NAME.test(name)) make(name, ok, no); else no(Object.assign(new Error('name'), { code: 'bad' })); }) };
}
// หน้านี้มาจากเว็บที่มีตัวส่งต่อไหม   เน็ตล่มหรือโควตาหมดก็ถือว่ามี จะได้บอกเหตุผลที่ถูก
export async function findRelay() { try { const r = await fetch('/room', { cache: 'no-store' }); return r.status === 429 || r.status >= 500 || (r.ok && (await r.text()) === 'relay') ? webRoom() : null; } catch { return /\.workers\.dev$|^localhost$/.test(location.hostname) ? webRoom() : null; } } // หน้าใน Claude ไม่มีตัวส่งต่อ

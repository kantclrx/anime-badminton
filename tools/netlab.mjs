// สองเครื่องผ่านเน็ตจำลองในโปรเซสเดียว ใช้ทั้งชุดทดสอบและเครื่องมือวัด
import { Duel } from '../js/net.js'; import { Bot } from '../js/bot.js';
const rng = a => () => (a = a * 16807 % 2147483647) / 2147483647;
// สองเครื่องผ่านเน็ตจำลอง   แต่ละเครื่องมีบอทเป็นนิ้วคน เห็นโลกจากมุมของตัวเอง
export function lab({ ms = 40, jit = 10, drop = 0, seed = 7, to = 5, kits = [] } = {}) {
  let t = 0; const r = rng(seed), q = [], L = { t: () => t, cut: [false, false], hid: [false, false], ev: [[], []], d: [] };
  const make = i => { const d = new Duel({ me: i, to, kit: kits[i] || null, now: () => t, id: 'z' + i + r() }); d.fingers = new Bot(0, i ? 'mid' : 'hard', seed + i); L.d[i] = d; return d; }; make(0); make(1); L.make = make;
  L.run = (sec, stop = () => false) => { const end = t + sec * 1000; let f = 0; while (t < end && !stop()) { t += 1000 / 60; f++; for (let k = q.length - 1; k >= 0; k--) if (q[k].at <= t) { const [x] = q.splice(k, 1); if (!L.cut[0] && !L.cut[1]) L.d[x.to].receive(x.m); }
      for (const i of [0, 1]) { const d = L.d[i]; if (L.hid[i]) continue; d.link(!L.cut[i]); d.acc = (d.acc || 0) + d.pace; if (d.acc >= 1) { d.acc--; if (d.w) { d.tick(() => { const v = d.view(); return d.fingers.step(v); }); if (d.w) d.view(); } L.ev[i].push(...d.events()); } if ((f + i) % 2 === 0 && r() >= drop) q.push({ at: t + ms + (r() + r() - 1) * jit, to: 1 - i, m: JSON.parse(JSON.stringify(d.message())) }); } } };
  L.start = () => { L.run(.5); for (const d of L.d) d.ready(); L.run(.5); }; return L;
}

// เน็ตช้าทำให้เห็นลูกผิดทิศแค่ไหน:  node tools/lag.mjs
import { lab } from './netlab.mjs';
for (const [name, o] of Object.entries({ 'ไปกลับ  50 ms': { ms: 25, jit: 5 }, 'ไปกลับ 100 ms': { ms: 50, jit: 12, drop: .01 }, 'ไปกลับ 160 ms': { ms: 80, jit: 20, drop: .02 }, 'ไปกลับ 240 ms': { ms: 120, jit: 30, drop: .03 } })) {
  let hits = 0, wrong = 0, late = [], stall = 0, ticks = 0;
  for (const seed of [3, 8, 21]) { const L = lab({ ...o, seed, to: 11 }), first = new Map(); const E = L.d.map(d => { const f = d.events.bind(d); d.events = () => { const l = f(); for (const e of l) { const key = d.me + ':' + (d.w?.hits ?? 0); if (e.k === 'hit' && e.i === 1) d.shown = [L.t(), e]; if (e.k === 'sure' && e.i === 1 && d.shown) { hits++; const a = d.shown[1]; if (a.kind !== e.kind || Math.abs(a.power - e.power) > .3 || a.fake !== e.fake) { wrong++; late.push(L.t() - d.shown[0]); } d.shown = null; } } return l; }; return d; }); L.start(); L.run(240, () => L.d.every(d => d.w && !d.live)); for (const d of L.d) if (d.rb) { stall += d.rb.stats.stallTicks; ticks += d.rb.stats.ticks; } }
  late.sort((a, b) => a - b); console.log(`${name}: ลูกของเพื่อน ${hits} ลูก เห็นผิดแบบก่อนแก้ ${(wrong / hits * 100).toFixed(1)}%  แก้ภายใน ${late.length ? late[late.length >> 1].toFixed(0) : 0} ms (ช้าสุด ${late.at(-1)?.toFixed(0) ?? 0})  หยุดรอ ${(stall / ticks * 100).toFixed(1)}%`);
}

// ตัวช่วยของคน: ไม่แตะจอยตอนลูกอยู่ฝั่งเขา = เดินกลับกลางคอร์ตเอง แล้วหยุดเท้าก่อนเขาตี   วิ่งเร็วเท่ากติกา ไม่ได้วิ่งไปหาลูกให้
import { meet, sideOf } from './sim.js';
export function rest(w, i, inp, mem) {
  const p = w.p[i], foe = w.p.find(q => q.team !== p.team); if (inp.x || inp.y || w.phase !== 'rally' || w.last !== p.team || p.sw) return inp;
  if (mem.k !== w.hits || w.sh.n % 8 === 0) { mem.k = w.hits; mem.j = meet(foe, w.sh, 1)?.j ?? 0; } if (mem.j - w.sh.n < 9) return inp;
  const s = sideOf(p), dx = -p.x, dz = s * 3.7 - p.z, d = Math.hypot(dx, dz), v = Math.hypot(p.vx, p.vz); if (d < .1 + v * .09) return inp; const m = Math.min(1, d * 2.2) / d; return { ...inp, x: dx * m * s, y: dz * m * s };
}

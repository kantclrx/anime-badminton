// การบินของลูกขนไก่: แรงต้านอากาศแบบของจริง (ความเร็วปลาย 6.8 ม./วิ) ลูกจึงพุ่งแล้วหน่วงแล้วทิ้งตัวเหมือนจริง
// rate = เวลาของลูกนั้นเร็วหรือช้ากว่าจริงกี่เท่า: ทุกลูกเป็น 1 (เท่าจริง) ยกเว้นลูกตบที่ช้าลงเล็กน้อยให้มือถือรับทัน
import { DMath as M } from './dmath.js';
export const COURT = { HW: 2.59, HL: 6.7, NET: 1.55, SHORT: 1.98, POST: 3.05 }, DT = 1 / 60;
const G = 9.81, K = G / (6.8 * 6.8);

export function fly(s, dt = DT) {
  const n = 3, h = dt * s.rate / n;
  for (let i = 0; i < n; i++) {
    const v = M.sqrt(s.vx * s.vx + s.vy * s.vy + s.vz * s.vz) * K;
    s.vx += (s.c - v * s.vx) * h; s.vy -= (G + v * s.vy) * h; s.vz -= v * s.vz * h;
    const z = s.z; s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h;
    if (!s.net && (z > 0) !== (s.z > 0)) {
      s.over = s.y;
      if (s.y < COURT.NET && s.y > .75 && M.abs(s.x) < COURT.POST) { s.net = 1; s.z = z > 0 ? .06 : -.06; s.vz *= -.05; s.vx *= .1; s.vy = M.min(0, s.vy * .2); s.rate = 1; s.c = 0; }
    }
  }
}
// บินในระนาบเดียว คืนระยะตกกับความสูงตอนผ่านเน็ต
function toss(y, v, a, net, h) {
  let vx = v * M.cos(a), vy = v * M.sin(a), x = 0, over = null;
  for (let i = 0; i < 1600 && y > .03; i++) { const k = M.sqrt(vx * vx + vy * vy) * K; vx -= k * vx * h; vy -= (G + k * vy) * h; const px = x, py = y; x += vx * h; y += vy * h; if (over === null && x >= net) over = py + (y - py) * (net - px) / (x - px); }
  return [x, over ?? 0];
}
function speed(y, a, far, net, h, cap = 90) { let lo = 1, hi = cap, o; for (let i = 0; i < 16; i++) { const v = (lo + hi) / 2; o = toss(y, v, a, net, h); if (o[0] < far) lo = v; else hi = v; } o = toss(y, hi, a, net, h); return [hi, o[1], o[0]]; }
// หาแรงและมุมให้ลูกไปตกตรงเป้า   angle = มุมตายตัว หรือ clear = ให้ผ่านเหนือเน็ตเท่านี้ (ตบ ดาด หยอด)
// time = อยากให้ลูกใช้กี่วินาทีจนตกถึงระดับเอว (1 เมตร) แล้วค่อยหา rate ให้เอง
export function aim(p, to, how) {
  const s = solve(p, to, how); if (!how.time) return s;
  const q = { ...s }; let n = 0; while ((q.y > 1 || (q.z > 0) === (p.z > 0)) && q.y > .03 && n++ < 300) fly(q);
  return solve(p, to, { ...how, rate: s.rate * n * DT / how.time });
}
function solve(p, to, { angle, clear, rate = 1, c = 0 }) {
  const dx = to.x - p.x, dz = to.z - p.z, far = M.hypot(dx, dz), net = far * M.abs(p.z) / (M.abs(dz) || 1), h = DT * rate / 3; let a, v;
  if (clear === undefined) { let net_; do { [v, net_] = speed(p.y, a = angle, far, net, h, 200); angle += .07; } while (net_ < COURT.NET + .12 && a < 1.25); } // ลูกงัดชิดเน็ตต้องชันขึ้นเองให้พ้น
  else { let lo = -.8, hi = 1.35; for (let i = 0; i < 13; i++) { a = (lo + hi) / 2; const o = speed(p.y, a, far, net, h); if (o[1] < COURT.NET + clear || o[2] < far - .05) lo = a; else hi = a; } a = hi; [v] = speed(p.y, a, far, net, h); }
  return { x: p.x, y: p.y, z: p.z, vx: v * M.cos(a) * dx / far, vy: v * M.sin(a), vz: v * M.cos(a) * dz / far, rate, c, net: 0 };
}
// ลูกโค้ง: ออกตัวเหมือนจะไปอีกทาง แล้วโค้งกลับมาลงจุดเดิมที่เล็ง   bend = อยากให้ดูเหมือนไปตกห่างจากจุดจริงกี่เมตร (ลูกเร็วโค้งได้น้อยกว่า)
export function curve(o, to, bend) {
  const run = s => { const q = { ...s }; let n = 0; while (q.y > .03 && n++ < 400) fly(q); return [q.x, n * DT * s.rate]; }, [, t] = run(o), c = M.max(-11, M.min(11, 3.2 * bend / (t * t))), s = { ...o, c };
  let k = 1.5 / t, [x] = run(s); for (let i = 0; i < 8 && M.abs(to.x - x) > .02; i++) { const dv = (to.x - x) * k, was = x; s.vx += dv; [x] = run(s); if (M.abs(x - was) > 1e-4) k = M.max(.05, M.min(6, dv / (x - was))); } return s; // ปรับทิศจนลงตรงเป้า
}
// เส้นทางทั้งลูก หนึ่งจุดต่อหนึ่งติ๊ก  คำนวณครั้งเดียวต่อการตีหนึ่งครั้ง
const memo = new Map();
export function pathOf(o) {
  const key = [o.x, o.y, o.z, o.vx, o.vy, o.vz, o.rate, o.c].join(); let p = memo.get(key); if (p) return p;
  const s = { ...o, net: 0 }; p = [{ x: s.x, y: s.y, z: s.z }];
  while (s.y > .03 && p.length < 400) { fly(s); p.push({ x: s.x, y: s.y, z: s.z }); }
  p.net = !!s.net; if (memo.size > 40) memo.delete(memo.keys().next().value); memo.set(key, p); return p;
}

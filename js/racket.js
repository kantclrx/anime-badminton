// ไม้แบด: ยาว 67.5 ซม. หัวทรงสี่เหลี่ยมมน (isometric) ตามไม้แข่งจริง   จุด 0 = กลางฝ่ามือ แกน y ชี้ไปหัวไม้
// กรอบกับก้านหนากว่าของจริงเล็กน้อย เพราะบนจอมือถือไม้กว้างไม่กี่พิกเซลและต้องอ่านท่าง้างจากมัน
import * as T from '../vendor/three.module.min.js';
const TAU = Math.PI * 2, HEAD = { y: .495, a: .099, b: .124 }, TOP = .625, BUTT = -.05;
const mix = (a, b, k) => a + (b - a) * k, step = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
// เส้นกลางกรอบ: มุมบนเหลี่ยมกว่า ด้านล่างสอบเข้าหาก้าน   a = 0 อยู่ขวา วนทวนเข็ม
const rim = (a, k = 1) => { const c = Math.cos(a), s = Math.sin(a), e = 2 / (s > 0 ? 2.55 : 2.2), y = Math.sign(s) * Math.abs(s) ** e, x = Math.sign(c) * Math.abs(c) ** e * (1 + .035 * y - .03 * Math.max(0, -y) ** 2); return [x * HEAD.a * k, HEAD.y + y * HEAD.b * k]; };

class Skin { // เก็บสามเหลี่ยมพร้อมสี
  constructor() { this.p = []; this.n = []; this.c = []; this.k = new T.Color(); }
  put(v, n, c) { this.p.push(...v); this.n.push(...n); this.k.set(c); this.c.push(this.k.r, this.k.g, this.k.b); }
  // ผืนตาราง: at(i, j) -> [จุด, แนวฉาก]   สีเลือกตามช่อง ขอบสีจึงคม
  sheet(I, J, at, color) { const G = []; for (let i = 0; i <= I; i++) { G.push([]); for (let j = 0; j <= J; j++) G[i].push(at(i, j)); } for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) { const a = G[i][j], b = G[i + 1][j], c = G[i + 1][j + 1], d = G[i][j + 1], k = color(i, j); for (const v of [a, b, c, a, c, d]) this.put(v[0], v[1], k); } return this; }
  // ท่อนหมุนรอบแกน y: keys = [y, รัศมีกว้าง, รัศมีหนา, สีของช่วงถัดไป]
  tube(keys, N, corner = 0) { return this.sheet(keys.length - 1, N, (i, j) => { const [y, a, b] = keys[i], t = (j + corner) / N * TAU, c = Math.cos(t), s = Math.sin(t), p = keys[Math.max(0, i - 1)], q = keys[Math.min(keys.length - 1, i + 1)], sl = (p[1] - q[1]) / Math.max(1e-4, q[0] - p[0]), l = Math.hypot(1, sl); return [[c * a, y, s * b], [c / l, sl / l, s / l]]; }, i => keys[i][3]); }
  done() { const g = new T.BufferGeometry(); for (const [k, v] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new T.Float32BufferAttribute(v, 3)); return g; }
}

export function racketGeo(L) {
  const S = new Skin(), N = 72, R = 8, main = L.frame, alt = L.frame2, dark = '#1d1a2b', pale = '#f4f6ff';
  // กรอบ: หน้าตัดรี ลึกกว่ากว้าง   ร่องเอ็นสีเข้มอยู่ขอบนอก แถบสีไขว้ที่ไหล่สองข้าง
  S.sheet(N, R, (i, j) => { const a = i / N * TAU, p = rim(a), q = rim(a + .01), o = rim(a - .01), tx = q[0] - o[0], ty = q[1] - o[1], l = Math.hypot(tx, ty) || 1, nx = ty / l, ny = -tx / l, t = (j + .5) / R * TAU, c = Math.cos(t), s = Math.sin(t), w = .0064, d = mix(.0064, .0076, step(.1, -.9, Math.sin(a))); return [[p[0] + nx * c * w, p[1] + ny * c * w, s * d], [nx * c, ny * c, s]]; }, (i, j) => {
    if (j === R - 1) return dark; const deg = i / N * 360, up = deg <= 180 ? Math.abs(deg - 90) : 180, low = Math.abs(deg - 270);
    if (up > 38 && up < 47 || up > 50 && up < 53) return pale; if (up < 38) return alt; return low < 34 ? dark : main; });
  // ข้อต่อรูปตัว T กลืนจากกรอบลงก้าน
  S.tube([[.330, .0056, .0056, main], [.342, .0072, .0068, main], [.356, .0088, .0074, pale], [.359, .0092, .0076, main], [.368, .0125, .0078, main], [.374, .0200, .0072, main], [.379, .0040, .0050, main]], 12);
  // ก้านกราไฟต์ มีวงสี
  S.tube([[.168, .0050, .0050, dark], [.205, .0050, .0050, alt], [.232, .0050, .0050, pale], [.236, .0050, .0050, dark], [.292, .0049, .0049, main], [.300, .0049, .0049, dark], [.304, .0049, .0049, main], [.334, .0049, .0049, main]], 10);
  // กรวยหัวด้ามกับแถบปิดกริป
  S.tube([[.170, .0050, .0050, pale], [.168, .0078, .0078, pale], [.150, .0108, .0104, main], [.142, .0142, .0134, main], [.136, .0142, .0134, dark]].reverse().map((k, i, A) => [...k.slice(0, 3), A[Math.min(A.length - 1, i + 1)][3]]), 12);
  // กริปแปดเหลี่ยมพันเฉียง: สันเทปเยื้องไปตามรอบวง
  { const y0 = BUTT + .012, y1 = .140, pitch = .021, J = 16, F = [0, .13, .22], turns = Math.ceil((y1 - y0) / pitch) + 1, I = turns * 3; S.sheet(I, J, (i, j) => { const k = i % 3, y = Math.max(y0, Math.min(y1, y0 + (Math.floor(i / 3) - 1 + F[k] + j / J) * pitch)), t = j / J * TAU, a = (k === 1 ? .0136 : .0150) * (1 + .03 * Math.cos(t * 8)) * (1 + .06 * step(.03, -.04, y)), c = Math.cos(t), s = Math.sin(t); return [[c * a, y, s * a * .92], [c, 0, s]]; }, i => i % 3 === 2 ? L.grip : L.grip2); }
  // ฝาท้ายด้ามบานออก
  S.tube([[BUTT, .0001, .0001, main], [BUTT + .0002, .0110, .0102, main], [BUTT + .003, .0160, .0148, main], [BUTT + .009, .0168, .0156, pale], [BUTT + .012, .0166, .0154, dark], [BUTT + .014, .0140, .0130, dark]], 12);
  return S.done();
}

// เอ็น 22 x 22 เส้น สานขึ้นลง มีลายสกรีนตรงกลางให้เห็นว่าหน้าไม้หันทางไหน
const PX = 1024, cache = new Map();
function weave(ink) {
  if (cache.has(ink)) return cache.get(ink); const c = document.createElement('canvas'); c.width = c.height = PX; const x = c.getContext('2d'), n = 22, g = PX / n; x.fillStyle = 'rgba(236,242,255,.10)'; x.fillRect(0, 0, PX, PX);
  const line = (a, b, w, h, up) => { x.fillStyle = up ? '#ffffff' : '#c3cbe6'; x.fillRect(a, b, w, h); };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const u = i * g, v = j * g, up = (i + j) % 2; const V = () => line(u + g / 2 - 5, v, 10, g, up), H = () => line(u, v + g / 2 - 5, g, 10, !up); if (up) { H(); V(); } else { V(); H(); } }
  // ลายขนไก่สามแฉก ทาเฉพาะบนเส้นเอ็น
  x.globalCompositeOperation = 'source-atop'; x.strokeStyle = ink; x.lineWidth = 62; x.lineJoin = 'miter'; for (const k of [0, 1]) { x.globalAlpha = .92; x.beginPath(); x.moveTo(PX * .30, PX * (.40 + k * .15)); x.lineTo(PX * .5, PX * (.56 + k * .15)); x.lineTo(PX * .70, PX * (.40 + k * .15)); x.stroke(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.premultiplyAlpha = true; t.anisotropy = 8; cache.set(ink, t); return t;
}
export function racketStrings(L) {
  const N = 48, p = [0, HEAD.y, 0], uv = [.5, .5], ix = []; for (let i = 0; i <= N; i++) { const q = rim(i / N * TAU, .972); p.push(q[0], q[1], 0); uv.push(.5 + q[0] / HEAD.a / 2.08, .5 + (q[1] - HEAD.y) / HEAD.b / 2.08); if (i < N) ix.push(0, i + 1, i + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  return new T.Mesh(g, new T.MeshBasicMaterial({ map: weave(L.ink), transparent: true, premultipliedAlpha: true, side: T.DoubleSide, depthWrite: false }));
}
export const SPOT = { mid: HEAD.y, top: TOP - .004, low: HEAD.y - HEAD.b + .004 };

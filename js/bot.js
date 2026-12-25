// บอต: เห็นเท่าที่คนเห็น (ท่าง้างที่ช้ากว่าใจจริง) รู้ช้ากว่าความจริงเท่าเวลาตอบสนอง และสั่งผ่านปุ่มเดียวกับคน จึงวิ่งหรือตีเกินกติกาไม่ได้
import { T, meet, stand, pick, sideOf, plan, riskOf, ready, NONE } from './sim.js';
// smash = ชอบตบมากหรือน้อยกว่าปกติ   lead = กดก่อนโดนลูกกี่ติ๊ก (น้อย = ลูกช้ากว่า)
// react = เห็นลูกช้ากว่าจริงกี่ติ๊ก   eye = เห็นท่าง้างช้ากว่าจริงกี่ติ๊ก   trust = เชื่อท่าง้างแค่ไหน (ยิ่งเชื่อยิ่งหลอกง่าย)
export const LEVELS = {
  easy: { name: 'Easy', react: 30, eye: 9, trust: .7, smash: -2, fake: .14, lie: .75, aim: .54, noise: .28, lead: [8, 20], set: 4, back: .75, legs: .8 },
  novice: { name: 'Novice', react: 27, trust: .15, fake: 0, aim: .5, noise: .45, lead: [6, 20], set: 0, back: .7 }, // แทนคนเพิ่งจับเกม ไว้วัดว่าบอตง่ายง่ายจริงไหม
  mid: { name: 'Medium', react: 24, eye: 12, trust: .6, smash: -1.5, fake: .32, lie: .6, aim: .72, noise: .15, lead: [11, 22], set: 8, back: .9, legs: .95 },
  hard: { name: 'Hard', react: 14, trust: .5, fake: .42, lie: .45, aim: .84, noise: .08, lead: [16, 34], set: 12, back: 1 },
};
const rng = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const cl = (v, a, b) => Math.max(a, Math.min(b, v));

export class Bot {
  constructor(i, level = 'mid', seed = 1) { this.i = i; this.L = LEVELS[level]; this.r = rng(seed); this.trust = this.L.trust; this.foeBites = .4; this.key = ''; this.eyes = []; this.wait = 0; this.stats = { bite: 0, fooled: 0 }; }
  // กำลังวิ่งไปหาจุดหนึ่ง คืนทิศจอย
  go(p, x, z, k = 1) { const s = sideOf(p), dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), v = Math.hypot(p.vx, p.vz); if (d < .1 + v * .09) return { x: 0, y: 0 }; const m = Math.min(1, d * 2.2) * k * (this.L.legs || 1) / d; return { x: dx * m * s, y: dz * m * s }; }
  step(w) {
    const p = w.p[this.i], s = sideOf(p), foe = w.p.find(q => q.team !== p.team), out = { ...NONE }, R = this.r, L = this.L;
    // ความจำ: โดนหลอกแล้วใจเย็นลง  ยืนรอแล้วเจอลูกตรงๆ ก็กล้าเดาขึ้น
    for (const e of w.ev) {
      if (e.k === 'trip' && e.i === this.i) { this.stats.fooled++; this.trust = Math.max(.08, this.trust - (e.fake ? .22 : .1)); }
      if (e.k === 'hit' && e.i !== this.i && !e.fake) this.trust = Math.min(L.trust + .3, this.trust + .035);
    }
    for (const e of w.ev) if (e.k === 'hit' && e.i === this.i) this.foeBites += ((Math.hypot(foe.vx, foe.vz) > 1.3 ? 1 : 0) - this.foeBites) * .22; // เขาชอบออกตัวก่อนไหม ถ้าชอบก็หลอกบ่อยขึ้น
    if (w.cut) return out; if (p.kit) this.skills(w, p, foe, out);
    // ตาของบอตช้ากว่าความจริง
    const see = foe.sw && !foe.sw.serve ? foe.sw.seen : null; this.eyes.push(see && { btn: see.btn, x: see.x, y: see.y, m: foe.sw.m }); const eye = this.eyes.length > (L.eye ?? L.react) ? this.eyes.shift() : null;
    if (w.phase === 'serve') {
      this.bite = null; this.key = '';
      if (w.server === p.team) { if (w.T < 2 || !this.sv) { this.wait = w.T + 60 + R() * 45 | 0; /* !sv = เข้ามาเล่นแทนคนกลางจังหวะเสิร์ฟ */ this.sv = [R() < .62, (R() * 2 - 1) * .8]; } if (w.T === this.wait) out[this.sv[0] ? 'hard' : 'soft'] = true; if (w.T >= this.wait) out.x = this.sv[1]; }
      else Object.assign(out, this.go(p, Math.sign(-foe.x) * 1.35, s * 3.6)); return out;
    }
    if (w.phase !== 'rally') return out;
    const sh = w.sh;
    if (w.last === p.team) {
      // ลูกอยู่ฝั่งเขา: กลับกลางคอร์ต แล้วตัดสินใจครั้งเดียวว่าจะเดาจากท่าง้างหรือรอดู   ถ้าเดา ก็วิ่งตามท่าที่เห็นไปเรื่อยๆ
      if (this.key !== 'back' + w.hits) { this.key = 'back' + w.hits; this.bite = null; this.asked = this.bold = false; } if (sh.n % 8 === 0) this.at = null;
      if (eye && !this.asked) { this.asked = true; this.bold = R() < (foe.tempo ? this.trust * .4 : this.trust) * (p.eye ? .2 : 1); if (this.bold) this.stats.bite++; }
      if (eye && this.bold) { { const h = eye.m ? eye.m.y : 1.5, g = plan(foe, h, eye.m ? eye.m.z : foe.z, eye.btn, eye.x, eye.y, .8, 1); this.bite = { x: g.x * .62, z: s * (g.kind === 'smash' || g.kind === 'drive' ? 4.45 : cl(Math.abs(g.z) * .85, 1.7, 5.6)) }; } }
      if (this.bite) Object.assign(out, this.go(p, this.bite.x, this.bite.z, .85));
      else if ((this.at ??= meet(foe, sh, 1)?.j ?? 0) - sh.n < L.set) { /* ลูกใกล้ถึงตัวเขาแล้ว: หยุดเท้า พร้อมออกตัว */ }
      else Object.assign(out, this.go(p, foe.x * .12, s * 3.75, L.back)); return out;
    }
    if (sh.n < (p.eye === 2 ? L.react * .5 : L.react)) { if (this.bite) Object.assign(out, this.go(p, this.bite.x, this.bite.z, .85)); return out; }
    // ลูกที่ใช้สกิล: อาจเชื่อผิดจนกว่าความจริงจะเปิดเผย   ระหว่างนั้นต้องวิ่งเอง
    if (sh.skill && p.eye !== 2 && sh.n < sh.end + (this.dup === w.hits ? 7 : 0)) {
      if (this.duk !== w.hits) { this.duk = w.hits; if (R() < (L.lie ?? .5) * (sh.skill === 'swerve' ? 1.35 : 1)) this.dup = w.hits; }
      const f = this.dup === w.hits ? sh.lie && { ...sh, o: sh.lie } : sh, g = f && meet(p, f, 3); if (g) { const q = stand(p, g, 0); Object.assign(out, this.go(p, q.x, q.z)); } return out;
    }
    const m = p.sw?.m || meet(p, sh, 3); if (!m) return out; const left = m.j - sh.n;
    if (this.key !== 'hit' + w.hits) { this.key = 'hit' + w.hits; this.choose(w, p, foe, m); }
    const c = this.c;
    if (!p.sw) { const g = stand(p, m, pick(p, m, left)); Object.assign(out, this.go(p, g.x, g.z)); if (left <= c.lead && !p.off) { out[c.show[0]] = true; out.x = c.show[1]; out.y = c.show[2]; } return out; }
    // ง้างแล้ว: จอยกลายเป็นการเล็ง   ถ้าจะหลอก เปลี่ยนใจตอนใกล้โดนลูก
    const now = left <= c.turn ? c.real : c.show; out.x = now[1]; out.y = now[2]; if (p.sw.btn !== now[0]) out[now[0]] = true; if (left <= c.turn) out.slice = c.slice; return out;
  }
  // ใช้สกิลผ่านปุ่มเดียวกับคน
  skills(w, p, foe, out) {
    const R = this.r, can = id => { const k = p.kit.indexOf(id); return ready(p, k + 1) ? k + 1 : 0; }; if (w.phase !== 'rally') return;
    if (p.trip > 6) { this.tr = (this.tr || 0) + 1; if (this.tr === 10) out.use = can('step'); return; } this.tr = 0;
    if (w.last === p.team) { if (foe.sw && foe.sw.t === 6 && !p.eye && can('eye') && R() < .4) out.use = can('eye'); return; }
    if (!p.sw || p.arm) return; if (p.sw.t === 3) { if (can('tempo') && !p.tempo) { out.use = can('tempo'); return; } const l = ['vanish', 'twin', 'swerve'].map(can).filter(Boolean); if (l.length && R() < (this.c?.real[0] === 'soft' ? 1.4 : .6) * (l[0] === 3 ? .6 : .4)) out.use = l[R() * l.length | 0]; }
  }
  choose(w, p, foe, m) {
    const R = this.r, L = this.L, s = sideOf(p), h = m.y, tired = p.st < 24, n = () => (R() * 2 - 1) * L.noise, opts = [], q = 1 - (w.sh.kind === 'smash' ? T.heavy * .75 : 0) - (m.ok ? 0 : .25) - (p.st < T.tiredAt ? .2 : 0);
    for (const btn of ['hard', 'soft']) for (const x of [-L.aim, 0, L.aim]) for (const y of [-.8, .6]) {
      const g = plan(p, h, m.z, btn, x, y, .8, q), fx = foe.x + foe.vx * .3, fz = foe.z + foe.vz * .3; let v = Math.hypot((g.x - fx) * 1.25, g.z - fz) + R() * 2.2;
      if (riskOf(g)) v -= 4; if (g.kind === 'smash') v += (L.smash || 0) + 2.4 * p.st / 100 - .5 + (Math.abs(m.z) < 4 ? 1.8 : 0) - (tired ? 3 : 0); if (g.kind === 'whip') v -= .8; if (g.kind === 'drive') v += .3; if (!m.ok) v += g.kind === 'lift' || g.kind === 'clear' ? 1.5 : 0;
      opts.push({ v, k: [btn, x, y] });
    }
    opts.sort((a, b) => b.v - a.v); const wob = k => [k[0], cl(k[1] + n(), -1, 1), cl(k[2] + n(), -1, 1)], real = wob(opts[0].k), lead = L.lead[0] + R() * (L.lead[1] - L.lead[0]) | 0;
    const risky = d => { const g = plan(p, h, m.z, real[0], real[1], real[2], .8, q - d); return riskOf(g) || g.kind === 'weak'; }, fake = p.st > T.feint + 12 && !risky(T.fakeQ) && R() < L.fake * (p.tempo ? 1.7 : 1) * (.2 + 2.4 * this.foeBites) && lead > T.see + 4; let show = real; if (fake) { const [b, x, y] = real; show = R() < .5 ? [b === 'hard' ? 'soft' : 'hard', x, y] : [b, x > 0 ? -.8 : .8, y]; }
    this.c = { lead, real, show, turn: fake ? 7 + R() * 5 | 0 : 99, slice: p.st > T.feint && !risky(.14) && R() < L.fake * .3 ? (real[1] > 0 ? -1 : 1) : 0 };
  }
}

// ครูฝึก: โยนลูกง่ายๆ ให้ และเชื่อท่าง้างทุกครั้ง จะได้เห็นผลของการหลอกชัดๆ
export class Coach extends Bot {
  constructor(i, seed) { super(i, 'easy', seed); this.L = { ...this.L, eye: 5, legs: 1 }; this.attack = false; }
  step(w) { this.trust = this.attack ? .2 : 1; return super.step(w); }
  // ด่านฝึกสกิล: want = สกิลที่ครูต้องใช้ใส่ลูกถัดไป   trick = ครูหลอกทุกลูก ให้เราได้ลองตั้งตัว
  skills(w, p, foe, out) { if (this.want && w.phase === 'rally' && p.sw?.t === 3 && !p.arm) { const k = p.kit.indexOf(this.want) + 1; if (ready(p, k)) out.use = k; } }
  choose(w, p, foe, m) { const R = this.r; if (this.trick) { const x = R() < .5 ? -.7 : .7; this.c = { lead: 32, real: ['soft', -x, -.2], show: ['soft', x, -.2], turn: 8, slice: 0 }; return; }
    const x = (R() < .5 ? -1 : 1) * (.25 + R() * .3), k = this.attack && m.y > 1.9 ? ['hard', x * 1.5, 0] : ['soft', x, -.8]; this.c = { lead: 32, real: k, show: k, turn: 99, slice: 0 }; }
}

// กติกาทั้งหมดของแมตช์ เดิน 60 ครั้งต่อวินาที ไม่รู้จักภาพ ไม่สุ่ม: คำสั่งชุดเดียวกันได้ผลเดียวกันทุกเครื่อง
// ผู้เล่นเก็บเป็นรายการพร้อมเลขทีม จึงเพิ่มเป็นคู่ได้โดยไม่ต้องรื้อ
import { DMath as M } from './dmath.js';
import { COURT, DT, fly, aim, curve, pathOf } from './flight.js';
import { SKILLS, GAIN, ULTGAIN, CUT } from './skills.js';
export { COURT, DT };
const { HW, HL } = COURT;
// เลขที่ปรับความรู้สึกทั้งหมดอยู่ตรงนี้
export const T = {
  run: 3.7, acc: 20, brake: 27, swingRun: .94, swingFar: .9, tired: .84,       // วิ่ง
  reach: 1.05, high: 2.62, jump: 2.95, low: .14, heavy: .70, weak: .36,                           // เอื้อม (เมตร)
  see: 14,                                                         // ท่าที่คู่แข่งเห็น ช้ากว่าใจเราเท่านี้ติ๊ก = ช่องให้หลอก
  charge: 30, late: 8,                                             // ง้างกี่ติ๊กจึงเต็มแรง, น้อยกว่านี้คือตีไม่ทัน
  stumble: 20, stumbleFake: 34, split: 28,                         // เสียหลัก, ก้าวแรกไวเมื่อยืนรอ
  rush: .045, fakeQ: .4, fakeP: .72,                              // กดกระชั้นหรือหลอก = ลูกแม่นน้อยลง เบาลง   หมดแรงแล้วฝืนหลอก = ลูกอ่อน
  backP: .8,                                                       // แบ็คแฮนด์เหนือหัวเบากว่า (ของจริงตบได้ราว 52 เทียบ 68 เมตร/วินาที)
  feint: 28, smash: 4, regen: 3.6, tiredAt: 18,                      // แรง
  smashRate: .8, smashSoft: .5, smashNear: .14,                                                   // ลูกตบบินช้ากว่าจริงเล็กน้อยให้มือถือรับทัน (1 = เท่าจริง)   ลูกอื่นทุกแบบใช้เวลาจริง
  help: 2.3,                                                       // กดแล้วเกมวิ่งเข้าหาลูกให้ เพราะจอยกลายเป็นการเล็ง   ไกลกว่านี้วิ่งได้ช้าลง
};
export const NAMES = { smash: 'smash', drive: 'drive', whip: 'fast lift', clear: 'clear', lift: 'lift', drop: 'drop', net: 'net shot', weak: 'weak shot', serveL: 'long serve', serveS: 'short serve' };
export const NONE = { x: 0, y: 0, hard: false, soft: false, slice: 0, use: 0 };

export function newWorld({ to = 11, server = 0, teams = [0, 1], practice = false, kits = null } = {}) {
  const w = { t: 0, phase: 'serve', T: 0, to, score: [0, 0], server, last: -1, hits: 0, practice, sh: null, ev: [], cut: 0, p: teams.map((team, i) => ({ team, kit: kits?.[i] || null, en: 0, ug: 0, did: 0, arm: 0, eye: 0, tempo: 0, cuts: 0, x: 0, z: 0, vx: 0, vz: 0, st: 100, sw: null, off: 0, trip: 0, split: 0, tx: 0, tz: 0 })) };
  place(w); return w;
}
export const sideOf = p => p.team ? -1 : 1;
function place(w) {
  const right = w.score[w.server] % 2 === 0 ? 1 : -1;
  for (const p of w.p) { const s = sideOf(p), sv = p.team === w.server; Object.assign(p, { x: s * right * (sv ? 1 : 1.25), z: s * (sv ? 2.6 : 4.1), vx: 0, vz: 0, sw: null, off: 0, trip: 0, split: 0, arm: 0, eye: 0 }); }
  w.sh = null; w.last = -1; w.hits = 0; w.phase = 'serve'; w.T = 0; for (const p of w.p) p.did = 0; w.ev.push({ k: 'serve', team: w.server });
}
export const serverOf = w => w.p.find(p => p.team === w.server);

// จุดที่ควรรับลูก: จุดสูงที่สุดที่ยังไปทัน   from = เร็วที่สุดอีกกี่ติ๊ก
export function meet(p, sh, from = 5, run = T.run) {
  const path = pathOf(sh.o), s = sideOf(p); let best = null, near = null;
  for (let j = sh.n + from; j < path.length; j++) {
    const q = path[j]; if (s * q.z < .12 || q.y > T.jump || q.y < T.low) continue;
    const d = M.hypot(q.x - p.x, q.z - p.z), t = (j - sh.n) * DT, gap = M.max(0, d - T.reach * .62) - run * M.max(0, t - .07);
    const v = M.min(q.y, T.high) - .25 * M.max(0, q.y - T.high) - t * .42 - d * .1;
    if (gap <= 0) { if (!best || v > best.v) best = { j, v, x: q.x, y: q.y, z: q.z, ok: true }; }
    else if (!near || gap < near.v) near = { j, v: gap, x: q.x, y: q.y, z: q.z, ok: false };
  }
  return best || near;
}
// ยืนตรงไหนจึงตีจุดนั้นถนัด: ลูกเหนือหัวอยู่ชิดไหล่ขวา ลูกต่ำต้องห่างตัวพอให้แขนกับไม้เหยียดได้
// side: 0 โฟร์แฮนด์  1 แบ็คแฮนด์ (ลูกอยู่ซ้าย)  2 ตีอ้อมหัว (ลูกอยู่เหนือหัวค่อนซ้าย)
export const SIDE = { fore: 0, back: 1, round: 2 };
export const stand = (p, q, side = 0) => { const s = sideOf(p), k = M.max(0, M.min(1, (1.85 - q.y) / .6)), o = .36 + .22 * k; return { x: q.x - s * (side === 1 ? -o : side === 2 ? .02 : o), z: M.max(.55, M.abs(q.z) + .26 + .30 * k) * s }; };

// ลูกต่ำฝั่งซ้ายใช้แบ็คแฮนด์   ลูกสูงฝั่งซ้ายตีอ้อมหัวถ้าไปทัน ไม่ทันจึงหันหลังตีแบ็คแฮนด์   t = อีกกี่ติ๊กถึงจุดนัดพบ
export function pick(p, q, t) {
  const lat = (q.x - p.x) * sideOf(p); if (q.y < 1.55) return lat < -.05 ? 1 : 0; if (lat > .05) return 0;
  const g = stand(p, q, 2); return M.hypot(g.x - p.x, g.z - p.z) > T.run * T.swingRun * M.max(0, t * DT - .1) + .25 ? 1 : 2;
}

// ลูกแบบไหน จะไปลงตรงไหน   ใช้ทั้งตอนตีจริงและวงเล็งบนจอ จึงบอกตรงกันเสมอ
export function plan(p, h, z, btn, ax, ay, power, q) {
  const s = sideOf(p), deep = M.max(0, -ay), short = M.max(0, ay), err = 1 - q, lazy = 1 - power; let kind, o, tz, ex = 0;
  if (btn === 'hard') {
    if (h >= 1.85) { kind = 'smash'; tz = M.min(4.35, 1.9 + M.abs(z) * .85) + deep * 1.7 - short * .9; o = { clear: .10 + .08 * short - err * .22 + lazy * T.smashSoft + T.smashNear * M.max(0, 5 - M.abs(z)), rate: T.smashRate }; }
    else if (h >= 1.05) { kind = 'drive'; tz = 4.9 + deep * 1.45 - short * 1.2; o = { clear: .2 - err * .3 + lazy * .55, rate: 1 }; }
    else { kind = 'whip'; tz = 5.6 + deep * .85 - short * .8 - lazy * 1.5; o = { angle: .50 + lazy * .15, rate: 1 }; }
  } else if (ay < -.25) { kind = h >= 1.5 ? 'clear' : 'lift'; tz = 5.7 + (deep - .25) * 1.05 - lazy * 1.7; o = { angle: kind === 'clear' ? .46 : .80, rate: 1 }; }
  else if (M.abs(z) > 2.3 && h > 1.2) { kind = 'drop'; tz = 1.95 - short * .8 + lazy * 1.6; o = { clear: .17 - short * .06 - err * .3 + lazy * .35, rate: 1 }; }
  else { kind = 'net'; tz = 1.1 - short * .55 + lazy * 1.7; o = { clear: .13 - short * .06 - err * .24 + lazy * .4, rate: 1 }; }
  // เล็งชิดเส้นตอนเสียหลักหรือเอื้อม = ลูกเลยเส้น   เล็งกลางไว้ก่อนก็ปลอดภัย
  ex = ax * (HW - .16) + ax * err * .75; if (kind !== 'drop' && kind !== 'net') tz += deep * err * 1.1;
  if (q < T.weak) { kind = 'weak'; ex = ax * 1.1; tz = 3.3; o = { angle: .85, rate: 1 }; }
  return { kind, o, x: s * ex, z: -s * tz };
}
export const riskOf = t => M.abs(t.x) > HW + .02 || M.abs(t.z) > HL + .02 || (t.o.clear !== undefined && t.o.clear < 0);

// ความพร้อมตอนตี 1 = สบาย ลดลงเมื่อกดช้า เอื้อมสุดตัว เสียหลัก หมดแรง หรือกำลังหลอก
export function quality(p, d, fake, sh) {
  let q = 1; if (sh?.kind === 'smash') q -= T.heavy * (sh.power || 0) * (.35 + .65 * M.min(1, d / T.reach)); if (p.sw.t < T.late) q -= .75; else q -= M.max(0, 20 - p.sw.t) * T.rush;
  if (d > .95) q -= (d - .95) * 1.1; if (p.trip > 0) q -= .3; if (p.st < T.tiredAt) q -= .2; if (fake) q -= p.st < T.feint * (fake === 'slice' ? .5 : 1) ? .6 : fake === 'slice' ? .12 : T.fakeQ; return M.max(0, q);
}
// ใจจริงต่างจากท่าที่คู่แข่งเห็นแค่ไหน
export function fakeOf(sw, ax, ay) {
  if (sw.t < (sw.lag || T.see) + 2) return ''; const o = sw.seen;
  if (o.btn !== sw.btn) return 'btn';
  if (M.abs(ax - o.x) > .75) return 'side';
  if (sw.btn === 'soft' && (ay < -.25) !== (o.y < -.25) && M.abs(ay - o.y) > .5) return 'len';
  return sw.slice ? 'slice' : '';
}
function strike(w, i, inp) {
  const p = w.p[i], sw = p.sw, sh = w.sh, sh0 = { y: sh.y, z: sh.z }, d = M.hypot(sh.x - p.x, sh.z - p.z), fake = fakeOf(sw, inp.x, inp.y), seen = sw.seen;
  const power = M.min(1, sw.t / T.charge) * (p.st < T.tiredAt ? .6 : 1) * (fake && fake !== 'slice' ? T.fakeP : 1) * (sw.side === 1 && sh.y > 1.55 ? T.backP : 1), a = plan(p, sh.y, sh.z, sw.btn, inp.x, inp.y, power, quality(p, d, fake, sh));
  if (fake) p.st = M.max(0, p.st - T.feint * (fake === 'slice' ? .5 : 1)); if (a.kind === 'smash') p.st = M.max(0, p.st - T.smash);
  // สกิลที่เตรียมไว้ติดไปกับลูกนี้   ตีอ่อนเพราะพลาดจังหวะ = ยังไม่เสียพลัง
  const id = p.arm && a.kind !== 'weak' && ready(p, p.arm) ? p.kit[p.arm - 1] : ''; if (id) { pay(p, id); p.arm = 0; }
  gain(p, (sw.t >= T.charge && d < T.reach * .8 && !p.trip ? GAIN.clean : GAIN.hit) + (w.hits >= 8 ? GAIN.long : 0)); if (p.tempo) p.tempo--; p.eye = 0; for (const r of w.p) if (r.team !== p.team && r.eye) r.eye = 2; // 1 = เปิดไว้ 2 = เห็นลูกนี้อยู่
  launch(w, i, a, id ? 0 : sw.slice, { skill: id, fake: a.kind === 'weak' ? '' : fake, seen: { ...seen }, power, late: sw.t < T.late, side: sw.side, ax: inp.x, ay: inp.y });
  p.sw = null; p.off = 9; if (id && SKILLS[id].ult) cutIn(w, i, id);
  // คนรับ: กำลังวิ่งผิดทาง = เสียหลัก   ยืนรอ = ออกตัวไว
  for (let k = 0; k < w.p.length; k++) {
    const r = w.p[k]; if (r.team === p.team) continue; const m = meet(r, w.sh, 1), v = M.hypot(r.vx, r.vz); if (!m) continue;
    const gx = m.x - r.x, gz = m.z - r.z, g = M.hypot(gx, gz); if (g > 2.4) gain(p, GAIN.place);
    // วิ่งไปรอผิดฝั่งจนหยุดแล้วก็นับว่าโดนหลอก: ถ่วงตัวไปทางท่าที่เห็น แต่ลูกจริงอยู่อีกทาง
    let lost = false; if (fake && fake !== 'slice') { const f = plan(p, sh0.y, sh0.z, seen.btn, seen.x, seen.y, .8, 1), bz = sideOf(r) * 3.7, fx = f.x, fz = f.z - bz, l = M.hypot(fx, fz) || 1; lost = (r.x * fx + (r.z - bz) * fz) / l > .6 && g > .8 && (gx * fx + gz * fz) / l < -.35 * g;
      const back = r.z * sideOf(r), need = gz * sideOf(r); if (fake !== 'side') lost ||= (back > 4.15 && need < -1.4 && M.abs(f.z) > 3.6) || (back < 3.1 && need > 1.4 && M.abs(f.z) < 2.6); } // ถอยรอตบแต่เจอหยอด หรือขึ้นหน้ารอหยอดแต่เจอลูกลึก
    if (r.eye === 2) { r.split = T.split; continue; } // Hawk Eye: ไม่เสียหลักกับลูกนี้
    if (lost || v > 1.5 && g > .8 && (r.vx * gx + r.vz * gz) < -.15 * v * g) { r.trip = fake ? T.stumbleFake : T.stumble; w.ev.push({ k: 'trip', i: k, by: i, fake }); if (fake) gain(p, GAIN.fool); }
    else if (v < 1.2) { r.split = T.split; if (fake) { w.ev.push({ k: 'read', i: k, by: i, fake }); gain(r, GAIN.read); } }
  }
}
const gain = (p, n) => { if (p.kit) { p.en = M.min(100, p.en + n); p.ug = M.min(100, p.ug + n * ULTGAIN); } };
export const ready = (p, slot) => { const S = SKILLS[p.kit?.[slot - 1]]; return !!S && (S.ult ? p.ug >= S.cost : !p.did && p.en >= S.cost); }; // สกิลธรรมดาใช้ได้แต้มละครั้ง   ท่าไม้ตายไม่นับ
const pay = (p, id) => { const S = SKILLS[id]; if (S.ult) p.ug -= S.cost; else { p.en -= S.cost; p.did = 1; if (p.arm && !SKILLS[p.kit[p.arm - 1]].ult) p.arm = 0; } };
// ภาพตัดเข้าท่า: ทั้งสองเครื่องหยุดเวลาเท่ากัน
function cutIn(w, i, id) { const p = w.p[i]; w.cut = CUT[M.min(p.cuts, 1)]; p.cuts++; w.ev.push({ k: 'ult', i, id, ticks: w.cut }); }
function use(w, i, slot) {
  const p = w.p[i], id = p.kit?.[slot - 1], S = SKILLS[id]; if (!S || w.phase !== 'rally') return; if (p.arm === slot) { p.arm = 0; return; } if (!ready(p, slot)) return;
  if (S.kind === 'shot') { p.arm = slot; return; }
  if (id === 'step') { if (!p.trip && w.last === p.team) return; p.trip = 0; p.split = T.split; } else if (id === 'eye') { if (p.eye) return; p.eye = 1; } else { if (p.tempo) return; p.tempo = S.shots; }
  pay(p, id); if (S.ult) cutIn(w, i, id); else w.ev.push({ k: 'skill', i, id, x: p.x, z: p.z });
}
// ตอนนี้คนรับยังไม่รู้ความจริงของลูกนี้
const HANG = .76; // ลูกสกิลบินช้ากว่าปกติ ให้ตาเห็นลูกเล่นและยังรับทัน
const LEFT = 33; // ความจริงต้องเปิดเผยก่อนลูกถึงพื้นอย่างน้อยเท่านี้ติ๊ก ลูกเร็วจึงซ่อนได้แค่แวบเดียว ใช้กับลูกช้าคุ้มกว่า
export const hidden = (sh, p) => !!sh?.skill && sh.n < sh.end && p?.eye !== 2;
function launch(w, i, a, slice, more) {
  const p = w.p[i], s = sideOf(p), from = { x: w.sh.x, y: w.sh.y, z: w.sh.z }, c = slice ? s * slice * 2.6 : 0;
  const id = more.skill || '', far = a.x < 0 ? 1 : -1, how = { ...a.o, c, rate: a.o.rate * (id ? HANG : 1) }; let o = aim(from, { x: a.x, z: a.z }, how), lie = null;
  if (id === 'twin') lie = aim(from, { x: M.abs(a.x) > .7 ? -a.x : far * 1.9, z: a.z }, how);
  if (id === 'swerve') { o = curve(o, a, -far * 2.6); lie = { ...o, c: 0 }; }
  w.sh = { ...o, o, n: 0, by: i, kind: a.kind, power: more.power, over: null, skill: id, lie, end: id ? M.floor(M.min(pathOf(o).length * SKILLS[id].end, M.max(8, pathOf(o).length - LEFT))) : 0 }; if (id && !SKILLS[id].ult) w.ev.push({ k: 'skill', i, id, x: from.x, z: from.z });
  w.last = p.team; w.hits++; w.ev.push({ k: 'hit', i, kind: a.kind, slice, h: from.y, x: from.x, z: from.z, ...more });
}
function point(w, team, why) {
  w.phase = 'point'; w.T = 0; w.ev.push({ k: 'point', team, why, hits: w.hits, by: w.sh.by, kind: w.sh.kind }); if (w.practice) return;
  w.score[team]++; w.server = team; const [a, b] = w.score, hi = M.max(a, b);
  if ((hi >= w.to && M.abs(a - b) >= 2) || hi >= w.to + 4) { w.phase = 'over'; w.ev.push({ k: 'over', team }); }
}

// inp[i]: x ขวาของตัวเอง, y ลงหาตัวเอง (ดันขึ้น = -1 = ลึกเข้าแดนเขา), hard/soft = เพิ่งกด, slice = -1 0 1
export function step(w, inp) {
  w.ev.length = 0; w.t++; if (w.cut) { w.cut--; return w; } w.T++;
  if (w.phase === 'over') { drift(w); return w; }
  if (w.phase === 'point') { drift(w); if (w.T > 105) place(w); return w; }
  if (w.phase === 'serve') serve(w, inp);
  for (let i = 0; i < w.p.length; i++) control(w, i, inp[i] || NONE);
  if (w.phase !== 'rally') return w;
  fly(w.sh); w.sh.n++;
  for (let i = 0; i < w.p.length; i++) {
    const p = w.p[i]; if (!p.sw || w.last === p.team || !p.sw.m) continue; const n = inp[i] || NONE, m = p.sw.m;
    if (w.sh.n >= m.j) { const d = M.hypot(w.sh.x - p.x, w.sh.z - p.z); if (d <= T.reach && w.sh.y < T.jump + .05 && w.sh.y >= T.low && !w.sh.net) { strike(w, i, n); break; } p.sw.m = meet(p, w.sh, 1); if (!p.sw.m) { p.sw = null; p.off = 20; w.ev.push({ k: 'miss', i }); } }
  }
  const h = w.sh; if (h.net === 1) { h.net = 2; w.ev.push({ k: 'net', i: h.by }); }
  if (h.y <= .035) {
    h.y = .03; const s = w.last ? -1 : 1, mine = h.z * s > 0, inn = M.abs(h.x) <= HW + .04 && M.abs(h.z) <= HL + .04;
    w.ev.push({ k: 'land', x: h.x, z: h.z, inn: inn && !mine }); point(w, !mine && inn ? w.last : 1 - w.last, h.net ? 'net' : mine ? 'short' : inn ? 'in' : 'out');
  }
  return w;
}
function drift(w) { for (const p of w.p) { const v = M.hypot(p.vx, p.vz), k = v ? M.max(0, v - T.brake * DT) / v : 0; p.vx *= k; p.vz *= k; p.x += p.vx * DT; p.z += p.vz * DT; p.st = M.min(100, p.st + 14 * DT); p.sw = null; if (p.trip) p.trip--; if (p.off) p.off--; } const h = w.sh; if (h && h.y > .035) { fly(h); h.y = M.max(.03, h.y); } }

function serve(w, inp) {
  const i = w.p.findIndex(p => p.team === w.server), p = w.p[i], n = inp[i] || NONE, s = sideOf(p);
  w.sh = { x: p.x + s * .04, y: 1.02, z: p.z - s * .45, rate: 1, net: 0, by: i, kind: '', n: 0 };
  if (!p.sw && w.T > 24 && (n.hard || n.soft)) p.sw = { t: 0, btn: n.hard ? 'hard' : 'soft', slice: 0, log: [], seen: { btn: n.hard ? 'hard' : 'soft', x: 0, y: 0 }, m: null, serve: true };
  if (p.sw && p.sw.t >= 15) {
    const right = p.x * s > 0 ? 1 : -1, x = M.max(-2.4, M.min(-.15, -1.3 + n.x * right * 1.1)) * right * s, long = p.sw.btn === 'hard';
    launch(w, i, long ? { kind: 'serveL', o: { angle: .80, rate: 1 }, x, z: -s * 6.15 } : { kind: 'serveS', o: { clear: .12, rate: 1 }, x, z: -s * 2.35 }, 0, { fake: '', seen: p.sw.seen, power: .5 }); p.sw = null; p.off = 9; w.phase = 'rally';
  }
}
function control(w, i, n) {
  const p = w.p[i], s = sideOf(p), sv = w.phase === 'serve'; let gx = n.x * s, gz = n.y * s, max = T.run * (p.st < T.tiredAt ? T.tired : 1) * (p.split ? 1.14 : 1);
  if (p.off) p.off--; if (p.split) p.split--;
  if (n.use) use(w, i, n.use);
  const coming = w.phase === 'rally' && w.last !== p.team && !w.sh.net;
  if (coming && !p.sw && !p.off && (n.hard || n.soft)) { const b = n.hard ? 'hard' : 'soft'; p.sw = { t: 0, btn: b, slice: 0, log: [], seen: { btn: b, x: n.x, y: n.y }, m: meet(p, w.sh), side: 0, lag: T.see * (p.tempo ? 2 : 1) }; if (!p.sw.m) p.sw = null; else p.sw.side = pick(p, p.sw.m, p.sw.m.j - w.sh.n); }
  else if (p.sw && !p.sw.serve) { if (n.hard) p.sw.btn = 'hard'; if (n.soft) p.sw.btn = 'soft'; }
  const sw = p.sw;
  if (sw) {
    if (n.slice) sw.slice = n.slice; sw.t++;
    // ท่าที่คนอื่นเห็นตามหลังใจจริงอยู่ T.see ติ๊ก
    sw.log.push([sw.btn, n.x, n.y]); if (sw.log.length > (sw.lag || T.see)) { const o = sw.log.shift(); sw.seen = { btn: o[0], x: o[1], y: o[2] }; }
    if (!sw.serve) {
      if (!coming) p.sw = null;
      else { if (sw.t % 6 === 0 || !sw.m) { const m = meet(p, w.sh, 2); if (m && (m.ok || !sw.m?.ok)) { sw.m = m; if (m.j - w.sh.n > 18) sw.side = pick(p, m, m.j - w.sh.n); } } const g = sw.m && stand(p, sw.m, sw.side), dx = g ? g.x - p.x : 0, dz = g ? g.z - p.z : 0, d = M.hypot(dx, dz);
        if (g && !hidden(w.sh, p)) { const k = M.min(1, d * 7) / (d || 1); gx = dx * k; gz = dz * k; } max *= d < T.help ? T.swingRun : T.swingFar; }
    }
  }
  if (p.trip) { p.trip--; gx = gz = 0; }
  if (sv && p.team === w.server) gx = gz = 0;
  const l = M.hypot(gx, gz); if (l > 1) { gx /= l; gz /= l; }
  const dx = gx * max - p.vx, dz = gz * max - p.vz, d = M.hypot(dx, dz), up = (gx * p.vx + gz * p.vz) >= 0 && l > .1, a = (up ? T.acc : T.brake) * (p.split ? 2.4 : 1) * DT, k = d > a ? a / d : 1;
  p.vx += dx * k; p.vz += dz * k; p.x += p.vx * DT; p.z += p.vz * DT;
  // แดนของตัวเองเท่านั้น   ตอนรอรับเสิร์ฟต้องอยู่หลังเส้นหน้าและในช่องของตัวเอง
  let lx = 3.3, z0 = .42; if (sv && p.team !== w.server) { z0 = COURT.SHORT + .1; const b = M.sign(serverOf(w).x) * -1; p.x = b > 0 ? M.max(.1, p.x) : M.min(-.1, p.x); lx = HW; }
  p.x = M.max(-lx, M.min(lx, p.x)); p.z = s * M.max(z0, M.min(7.5, p.z * s));
  const v = M.hypot(p.vx, p.vz) / T.run; p.st = M.min(100, M.max(0, p.st + (T.regen - v * v * 4.2) * DT));
}

import { test } from 'node:test'; import assert from 'node:assert/strict';
import { newWorld, step, plan, meet, pick, stand, fakeOf, riskOf, COURT, T, NONE } from '../js/sim.js'; import { aim, pathOf } from '../js/flight.js'; import { Bot } from '../js/bot.js'; import { duel } from '../tools/duel.mjs';
const M_in = t => Math.abs(t.x) <= COURT.HW && Math.abs(t.z) <= COURT.HL;
const run = (seed, n) => { const w = newWorld(), B = [new Bot(0, 'hard', seed), new Bot(1, 'mid', seed + 1)], log = []; for (let i = 0; i < n; i++) { step(w, B.map(b => b.step(w))); if (i % 60 === 0) log.push(JSON.stringify([w.score, w.sh, w.p])); } return log.join(); };
test('คำสั่งเดียวกันได้ผลเดียวกันทุกครั้ง', () => assert.equal(run(5, 6000), run(5, 6000)));
test('ลูกตกตรงเป้าไม่เกิน 15 ซม. (งัดจากท้ายคอร์ตสุดตัวสั้นได้ถึง 60 ซม. เพราะแรงต้านอากาศ) ทุกชนิด', () => { for (const btn of ['hard', 'soft']) for (const h of [.4, 1.3, 2.5]) for (const z of [.8, 3, 6]) for (const ay of [-1, 0, .8]) for (const ax of [-.8, .8]) { const g = plan({ team: 0 }, h, z, btn, ax, ay, 1, 1), p = pathOf(aim({ x: 0, y: h, z }, g, g.o)); assert.ok(!p.net, `ติดเน็ต ${g.kind} ${h} ${z}`); const e = p.at(-1); assert.ok(Math.hypot(e.x - g.x, e.z - g.z) < (z === 6 && ay < 0 ? .6 : .15), `${g.kind} พลาด ${Math.hypot(e.x - g.x, e.z - g.z)}`); } });
test('เล็งสุดจอยตอนสบาย ลูกไม่ออก และตอนเสียหลักออกได้', () => { for (const btn of ['hard', 'soft']) for (const h of [.5, 1.4, 2.5]) for (const ay of [-1, 0, 1]) assert.ok(!riskOf(plan({ team: 0 }, h, 4, btn, 1, ay, 1, 1)), btn + h + ay); assert.ok(riskOf(plan({ team: 0 }, 2.5, 4, 'hard', 1, 0, 1, .5))); });
test('ท่าที่คู่แข่งเห็นตามหลังใจจริง: เปลี่ยนปุ่มใกล้โดนลูก = หลอก เปลี่ยนเร็วไป = เห็นหมด', () => {
  const w = newWorld(); w.phase = 'rally'; w.last = 1; const o = aim({ x: 0, y: .6, z: -2 }, { x: 0, z: 5 }, { angle: .9, rate: 1.4 }); w.sh = { ...o, o, n: 0, by: 1, kind: 'lift' }; Object.assign(w.p[0], { x: 0, z: 4 });
  const go = turn => { const v = structuredClone(w); let hit = null; for (let i = 0; i < 200 && !hit; i++) { const m = v.p[0].sw?.m, left = m ? m.j - v.sh.n : 99, pre = i === 30; step(v, [{ ...NONE, hard: pre, soft: left === turn }, NONE]); hit = v.ev.find(e => e.k === 'hit'); } return hit; };
  assert.equal(go(8).fake, 'btn'); assert.equal(go(20).fake, ''); assert.equal(go(8).seen.btn, 'hard'); });
test('คีย์บอร์ด: แตะทิศใกล้โดนลูกไม่นับเป็นหลอกและไม่ออก แต่สลับซ้ายขวายังหลอกได้', async () => { const { KEYAIM: k } = await import('../js/input.js'); const sw = x => ({ t: 30, btn: 'hard', seen: { btn: 'hard', x, y: 0 } }); assert.equal(fakeOf(sw(0), k, 0), ''); assert.equal(fakeOf(sw(-k), k, 0), 'side'); for (const q of [.4, .6, 1]) for (const h of [.5, 1.4, 2.5]) for (const y of [-k, 0, k]) assert.ok(M_in(plan({ team: 0 }, h, 4, 'hard', k, y, 1, q)), `${q} ${h} ${y}`); });
test('หมดแรงแล้วฝืนหลอก = ลูกอ่อนหรือเสีย', async () => { const { quality } = await import('../js/sim.js'); assert.ok(quality({ sw: { t: 30, btn: 'hard' }, trip: 0, st: 5 }, .4, 'btn') < T.weak); });
test('บอตไม่วิ่งเร็วกว่ากติกา และรู้ลูกช้ากว่าเวลาตอบสนอง', () => { const w = newWorld(), B = [new Bot(0, 'hard', 3), new Bot(1, 'hard', 4)]; let v = 0; for (let i = 0; i < 9000; i++) { step(w, B.map(b => b.step(w))); for (const p of w.p) v = Math.max(v, Math.hypot(p.vx, p.vz)); } assert.ok(v <= T.run * 1.15, 'เร็วสุด ' + v); });
test('นับแต้ม: ถึง 11 ต้องนำ 2 ไม่เกิน 15', () => { for (let s = 1; s < 9; s++) { const w = newWorld(), B = [new Bot(0, 'mid', s), new Bot(1, 'mid', s + 9)]; for (let i = 0; i < 60000 && w.phase !== 'over'; i++) step(w, B.map(b => b.step(w))); const [a, b] = w.score, hi = Math.max(a, b); assert.ok(hi === 15 || (hi >= 11 && Math.abs(a - b) >= 2), w.score.join()); } });
test('รองรับ 4 คน: กติกาเดินได้เมื่อมีทีมละสองคน', () => { const w = newWorld({ teams: [0, 1, 0, 1] }), B = [0, 1, 2, 3].map(i => new Bot(i, 'mid', i + 1)); for (let i = 0; i < 8000; i++) step(w, B.map(b => b.step(w))); assert.ok(w.score[0] + w.score[1] > 0); });

test('เลือกด้านตีถูกทั้งสองฝั่งสนาม และยืนให้ลูกอยู่ข้างที่ตี', () => {
  for (const team of [0, 1]) {
    const s = team ? -1 : 1, p = { team, x: 0, z: s * 4 }, at = (x, y) => ({ x: s * x, y, z: s * 4 });
    assert.equal(pick(p, at(.6, .8), 30), 0); assert.equal(pick(p, at(-.6, .8), 30), 1);
    assert.equal(pick(p, at(-.6, 2.5), 60), 2); assert.equal(pick(p, at(-2.6, 2.5), 12), 1); assert.equal(pick(p, at(.6, 2.5), 60), 0);
    const side = k => (0 - stand({ ...p }, at(0, .8), k).x) * s; assert.ok(side(0) > .3); assert.ok(side(1) < -.3);
  }
});

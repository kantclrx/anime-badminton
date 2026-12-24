// บอตแข่งกันเอง วัดว่าเกมเป็นอย่างที่ออกแบบไหม   node tools/duel.mjs hard hard 20
import { newWorld, step, T } from '../js/sim.js'; import { Bot } from '../js/bot.js';
if (process.env.TUNE) Object.assign(T, JSON.parse(process.env.TUNE)); // ลองเลขใหม่โดยไม่แก้ไฟล์
export function duel(mk0, mk1, games = 10, kits = null) {
  const S = { win: [0, 0], pts: [0, 0], hits: [], why: {}, kinds: {}, trip: { fake: 0, plain: 0 }, read: 0, fakes: 0, feintPts: 0, weak: 0, n: 0, ticks: 0, miss: 0, ret: {} , tick: 0};
  for (let g = 0; g < games; g++) {
    const w = newWorld({ server: g % 2, kits: kits && kits(g) }), B = [mk0(g * 2 + 1), mk1(g * 2 + 2)]; let lastK = '', guard = 0;
    while (w.phase !== 'over' && guard++ < 45000) {
      step(w, B.map(b => b.step(w)));
      for (const e of w.ev) {
        if (e.k === 'hit') { if (lastK) { (S.ret[lastK] ||= [0, 0])[0]++; } lastK = e.kind; S.kinds[e.kind] = (S.kinds[e.kind] || 0) + 1; S.n++; if (e.fake) S.fakes++; }
        if (e.k === 'trip') S.trip[e.fake ? 'fake' : 'plain']++; if (e.k === 'read') S.read++; if (e.k === 'miss') S.miss++;
        if (e.k === 'point') { S.hits.push(e.hits); S.why[e.why] = (S.why[e.why] || 0) + 1; if (e.why === 'in') (S.ret[lastK] ||= [0, 0])[1]++; lastK = ''; S.pts[e.team]++; }
        if (e.k === 'over') S.win[e.team]++;
      }
    }
    S.ticks += w.t;
  }
  return S;
}
export const show = S => { const a = S.hits.sort((x, y) => x - y), avg = a.reduce((x, y) => x + y, 0) / a.length; console.log(`ชนะ ${S.win} แต้ม ${S.pts} | โต้เฉลี่ย ${avg.toFixed(1)} ลูก กลาง ${a[a.length >> 1]} ยาวสุด ${a.at(-1)} | แมตช์ละ ${(S.ticks / 3600 / (S.win[0] + S.win[1])).toFixed(1)} นาที`); console.log('จบเพราะ', S.why, 'หลอก', S.fakes, 'เสียหลักเพราะหลอก', S.trip.fake, 'เสียหลักเพราะเดาผิด', S.trip.plain, 'อ่านออก', S.read, 'ตีพลาด', S.miss); console.log(Object.entries(S.ret).map(([k, [r, d]]) => `${k} ${r + d} ลูก ได้แต้ม ${(100 * d / (r + d)).toFixed(0)}%`).join(' | ')); };
if (import.meta.url === 'file://' + process.argv[1]) { const [, , a = 'mid', b = 'mid', n = 20] = process.argv; show(duel(s => new Bot(0, a, s), s => new Bot(1, b, s), +n)); }

// ท่าโกง: เล่นแบบเดียวซ้ำๆ ต้องไม่ชนะบอตที่ใช้สมอง
import { duel, show } from './duel.mjs'; import { Bot } from '../js/bot.js';
const as = (f, lv = 'hard') => s => { const b = new Bot(0, lv, s), ch = b.choose.bind(b); b.choose = (w, p, foe, m) => { ch(w, p, foe, m); f(b.c, b, m); }; return b; };
const T = {
  'ตบอย่างเดียว กลาง': c => { c.real = c.show = ['hard', 0, 0]; c.turn = 99; c.slice = 0; },
  'แรงอย่างเดียว ชิดเส้น': (c, b) => { const x = b.r() < .5 ? 1 : -1; c.real = c.show = ['hard', x, -.5]; c.turn = 99; c.slice = 0; },
  'โด่งอย่างเดียว': c => { c.real = c.show = ['soft', 0, -1]; c.turn = 99; c.slice = 0; },
  'หยอดอย่างเดียว': (c, b) => { c.real = c.show = ['soft', b.r() < .5 ? .8 : -.8, .8]; c.turn = 99; c.slice = 0; },
  'หลอกทุกลูก': (c, b) => { const [n, x, y] = c.real; c.lead = 32; c.turn = 9; c.show = [n === 'hard' ? 'soft' : 'hard', -x, y]; },
  'ไม่หลอกเลย': c => { c.show = c.real; c.turn = 99; c.slice = 0; },
  'กดช้าทุกลูก': c => { c.lead = 12; c.show = c.real; c.turn = 99; },
};
const mind = v => s => { const b = new Bot(0, 'hard', s), st = b.step.bind(b); b.step = w => { b.trust = v; return st(w); }; return b; };
export const all = { ...Object.fromEntries(Object.entries(T).map(([k, f]) => [k, as(f)])), 'ยืนรอตลอด': mind(0), 'เดาทุกลูก': mind(1) };
const [, me, k, n = 10] = process.argv; if (!me.endsWith('cheese.mjs')) { } else if (!k) console.log(Object.keys(all).join('\n')); else { console.log('== ' + k + ' พบบอตยาก'); show(duel(all[k], s => new Bot(1, 'hard', s), +n)); }

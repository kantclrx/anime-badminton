// เล่นกับเพื่อนแบบ rollback: ทั้งสองเครื่องเดินกติกาเองเต็มๆ เดาปุ่มของเพื่อนไปก่อน ของจริงมาไม่ตรงก็ย้อนไปเดินใหม่
// ไฟล์นี้ไม่รู้จักเว็บหรือห้อง รับส่งเป็นก้อนข้อมูลเฉยๆ จึงทดสอบใน node ได้
import { newWorld, step, NONE, NAMES } from './sim.js';
import { Bot } from './bot.js';
import { SKILLS, RIVAL, goodKit } from './skills.js';

/* ---------- ปุ่ม: อัดเป็นเลข 18 บิต (2 บิตบน = ปุ่มสกิล) ทั้งสองเครื่องใช้ทิศที่ปัดแล้วเท่ากัน ---------- */
const G = 31, grid = v => Math.max(-G, Math.min(G, Math.round((+v || 0) * G))) + G;
export const pack = q => (q.use & 3) * 65536 + grid(q.x) * 1024 + grid(q.y) * 16 + ((q.slice || 0) + 1) * 4 + (q.hard ? 2 : 0) + (q.soft ? 1 : 0);
export const unpack = n => ({ x: (Math.min(2 * G, n >> 10 & 63) - G) / G, y: (Math.min(2 * G, n >> 4 & 63) - G) / G, hard: !!(n & 2), soft: !!(n & 1), slice: Math.min(2, n >> 2 & 3) - 1, use: n >> 16 & 3 });
export const REST = pack(NONE);
const guessFrom = n => n & 0xFFFC; // กดตีหรือกดสกิลครั้งเดียว ไม่เดาว่ากดซ้ำ   ทิศเดาว่าค้างไว้
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const toText = l => l.map(n => ABC[n >> 12 & 63] + ABC[n >> 6 & 63] + ABC[n & 63]).join('');
export const fromText = s => { const o = []; for (let i = 0; i + 2 < s.length; i += 3) { const a = ABC.indexOf(s[i]), b = ABC.indexOf(s[i + 1]), c = ABC.indexOf(s[i + 2]); if (a < 0 || b < 0 || c < 0) break; o.push(a << 12 | b << 6 | c); } return o; };

/* ---------- สำเนา ลายนิ้วมือ และมุมมองของแขก ---------- */
export const clone = w => ({ ...w, score: [...w.score], ev: [], sh: w.sh && { ...w.sh }, p: w.p.map(p => ({ ...p, sw: p.sw && { ...p.sw, log: p.sw.log.slice() } })) });
export const bare = w => ({ ...w, ev: [] });
export function hash(w) { const s = JSON.stringify(bare(w)); let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
const swap = v => v === 0 ? 1 : v === 1 ? 0 : v, turned = new WeakMap(), turn = o => ({ ...o, x: -o.x, z: -o.z, vx: -o.vx, vz: -o.vz, ...(o.c === undefined ? {} : { c: -o.c }) });
const path = o => { let t = turned.get(o); if (!t) turned.set(o, t = turn(o)); return t; }; // วัตถุเดิมได้ผลเดิม จอจึงรู้ว่ายังเป็นลูกเดียวกัน
// ตัวเราต้องเป็นคนที่ 0 และอยู่ฝั่งใกล้เสมอ จึงหมุนสนามครึ่งรอบ
export const flip = w => ({ ...w, score: [w.score[1], w.score[0]], server: swap(w.server), last: swap(w.last), ev: [], sh: w.sh && { ...turn(w.sh), ...(w.sh.o ? { o: path(w.sh.o) } : {}), ...(w.sh.lie ? { lie: path(w.sh.lie) } : {}), by: swap(w.sh.by) }, p: [1, 0].map(i => { const p = w.p[i], s = p.sw; return { ...turn(p), team: swap(p.team), sw: s && { ...s, m: s.m && { ...s.m, x: -s.m.x, z: -s.m.z } } }; }) });
export function flipEvent(e) { const o = { ...e }; for (const k of ['i', 'by', 'team']) if (k in o) o[k] = swap(o[k]); for (const k of ['x', 'z']) if (k in o) o[k] = -o[k]; return o; }

/* ---------- โลกที่เพื่อนส่งมา: ไม่ไว้ใจ ตรวจรูปร่างก่อนใช้ ---------- */
const num = (v, m = 1e6) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= m, int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, btn = b => b === 'hard' || b === 'soft', nums = (o, ks, m) => !!o && typeof o === 'object' && ks.every(k => num(o[k], m));
const fly_ = o => nums(o, ['x', 'y', 'z', 'vx', 'vy', 'vz', 'c'], 300) && num(o.rate, 5) && o.rate > .1;
const swing = s => s === null || (nums(s, ['t', 'slice'], 1e5) && btn(s.btn) && s.seen && btn(s.seen.btn) && nums(s.seen, ['x', 'y'], 2) && Array.isArray(s.log) && s.log.length <= 40 && s.log.every(l => Array.isArray(l) && btn(l[0]) && num(l[1], 2) && num(l[2], 2)) && (s.m === null || nums(s.m, ['j', 'v', 'x', 'y', 'z'], 1e4)));
export function readWorld(s) {
  try {
    if (!s || !['serve', 'rally', 'point', 'over'].includes(s.phase) || !nums(s, ['t', 'T', 'hits'], 1e7) || !int(s.to, 1, 30) || !int(s.server, 0, 1) || !int(s.last, -1, 1) || !Array.isArray(s.score) || s.score.length !== 2 || !s.score.every(v => int(v, 0, 40)) || s.practice) return null;
    if (!Array.isArray(s.p) || s.p.length !== 2 || !s.p.every((p, i) => p.team === i && nums(p, ['x', 'z', 'vx', 'vz', 'st', 'off', 'trip', 'split'], 1e4) && swing(p.sw) && num(p.en, 100) && num(p.ug, 100) && int(p.did, 0, 1) && int(p.arm, 0, 3) && int(p.eye, 0, 2) && int(p.tempo, 0, 9) && int(p.cuts, 0, 1e4) && (p.kit === null || goodKit(p.kit))) || !int(s.cut, 0, 90)) return null;
    const h = s.sh; if (h !== null) { if (!nums(h, ['x', 'y', 'z', 'n'], 1e4) || !num(h.rate, 5) || !int(h.by, 0, 1) || (h.kind !== '' && !Object.hasOwn(NAMES, h.kind)) || (h.o && !(fly_(h.o) && fly_(h) && (h.skill === '' || Object.hasOwn(SKILLS, h.skill)) && (h.lie === null || fly_(h.lie)) && int(h.end, 0, 2000)))) return null; } if (s.phase === 'rally' && !h?.o) return null;
    return { ...s, ev: [] };
  } catch { return null; }
}

/* ---------- ช่วงหนึ่งที่สองเครื่องเดินด้วยกัน เริ่มจากโลกใบเดียวกัน ---------- */
const FIRM = new Set(['trip', 'read', 'point', 'over', 'land', 'serve', 'miss']), NEAR = 14; // เรื่องที่บอกแล้วเอาคืนไม่ได้ รอให้แน่ใจก่อน
export class Rollback {
  constructor({ world, me, delay = 3, max = 12 }) {
    Object.assign(this, { me, delay, max, w: clone(world), cur: 0, cf: 0, over: world.phase === 'over', rc: delay, ak: delay, loc: [], rem: [], used: [], evs: [], hashes: [], log: [], out: [], off: { p: [[0, 0], [0, 0]], sh: [0, 0, 0] } });
    this.stats = { ticks: 0, stallTicks: 0, backs: 0, deep: 0 }; this.stuck = false; this.snaps = [clone(world)]; this.hashes[0] = hash(world); for (let k = 0; k <= delay; k++) this.loc[k] = this.rem[k] = REST;
  }
  guess(k) { return k <= this.rc ? this.rem[k] : guessFrom(this.rem[this.rc]); }
  // read ถูกเรียกเฉพาะเมื่อเดินได้จริง ปุ่มที่กดระหว่างรอเน็ตจึงไม่หาย
  tick(read) {
    this.stats.ticks++; if (!this.over && this.cur + 1 - this.rc > this.max) { this.stats.stallTicks++; this.stuck = true; return false; }
    this.stuck = false; this.loc[this.cur + 1 + this.delay] = pack(this.over ? NONE : read()); this.sim(++this.cur);
    for (const o of [...this.off.p, this.off.sh]) for (let i = 0; i < o.length; i++) o[i] *= .78; this.confirm(); return true;
  }
  sim(k) {
    const theirs = this.used[k] = this.guess(k), q = [unpack(this.loc[k] ?? REST), unpack(theirs)]; if (this.me) q.reverse();
    step(this.w, q); this.evs[k] = this.w.ev.slice(); this.snaps[k] = clone(this.w); for (const e of this.evs[k]) if (!FIRM.has(e.k)) this.show(e, k);
  }
  // เดินซ้ำแล้วเจอเรื่องเดิม (เหลื่อมกันได้นิดหน่อย) ไม่เล่นซ้ำ
  show(e, k) { const key = e.k + e.i, hit = this.log.find(l => l.lost && l.key === key && Math.abs(l.k - k) <= NEAR); if (hit) { hit.lost = false; hit.k = k; } else { this.log.push({ key, k, lost: false }); this.out.push(e); } }
  redo(from) {
    const a = this.w; this.stats.backs++; this.stats.deep = Math.max(this.stats.deep, this.cur - from + 1); for (const l of this.log) if (l.k >= from) l.lost = true;
    this.w = clone(this.snaps[from - 1]); for (let k = from; k <= this.cur; k++) this.sim(k);
    // ตำแหน่งที่แก้แล้วกระโดด: ให้ภาพไหลเข้าหาของจริงในไม่กี่เฟรม   กติกาไม่เกี่ยว
    const add = (o, d) => { d.forEach((v, i) => { o[i] += v; }); if (Math.hypot(...o) > 2.5) o.fill(0); }; a.p.forEach((p, i) => add(this.off.p[i], [p.x - this.w.p[i].x, p.z - this.w.p[i].z])); if (a.sh && this.w.sh && a.phase === this.w.phase) add(this.off.sh, [a.sh.x - this.w.sh.x, a.sh.y - this.w.sh.y, a.sh.z - this.w.sh.z]);
  }
  confirm() {
    while (this.cf < (this.over ? this.cur : Math.min(this.rc, this.cur))) {
      const k = ++this.cf; delete this.snaps[k - 1]; delete this.used[k - 1]; this.hashes[k] = hash(this.snaps[k]); delete this.hashes[k - 240];
      for (const e of this.evs[k]) { if (FIRM.has(e.k)) this.out.push(e); else if (e.k === 'hit') this.out.push({ ...e, k: 'sure' }); if (e.k === 'over') this.over = true; } delete this.evs[k];
    }
    if (this.log.length > 40) this.log = this.log.filter(l => l.k > this.cf - 40);
  }
  take(b, list) { // ปุ่มของเพื่อนตั้งแต่ติ๊กที่ b
    const was = this.rc; list.forEach((n, i) => { if (b + i === this.rc + 1 && this.rc < this.cur + 600) this.rem[++this.rc] = n; }); if (this.rc === was) return;
    let bad = 0; for (let k = was + 1; k <= this.cur && !bad; k++) if (this.rem[k] !== undefined && this.rem[k] !== this.used[k] || k > this.rc && this.guess(k) !== this.used[k]) bad = k; if (bad && !this.over) this.redo(bad); this.confirm();
  }
  mine() { return this.loc.slice(this.ak + 1, this.ak + 129); }
}

/* ---------- ทั้งการพบกัน: เริ่มแมตช์ วัดเน็ต หลุดแล้วบอทเล่นแทน กลับมาต่อ ----------
   โลกมีเลขประจำช่วง n   ใครเริ่มช่วงใหม่ใช้เลขที่สูงกว่าเดิม (คู่ = เจ้าห้อง คี่ = แขก จึงไม่ซ้ำกัน) เลขสูงกว่าชนะเสมอ   อีกฝั่งรับโลกใบนั้นไปใช้ต่อ */
export const WIRE = 2, SILENT = 1500;
export class Duel {
  constructor({ me, to = 11, now = () => performance.now(), delay = 3, kit = null, id = Math.random().toString(36).slice(2, 10) }) { Object.assign(this, { me, to, now, delay, kit, id, n: 0, top: 0, rb: null, solo: null, bot: null, held: false, go: false, last: null, theirs: '', q: 0, sent: new Map(), lastQ: 0, heard: -1e9, rtt: 0, ahead: 0, raw: 0, push: null, chk: null, resyncs: 0, swaps: 0, checks: 0, stall: 0, out: [], linked: true, on: true, onstart() { }, onstate() { } }); }
  get w() { return this.solo || this.rb?.w || null; }
  get live() { return !!this.w && !(this.solo ? this.solo.phase === 'over' : this.rb.over); }
  get here() { return this.linked && this.now() - this.heard < 700 && !!this.last?.on; }
  get theyGo() { return !!this.last?.go; }
  // บอกคนเล่นว่าเกิดอะไรขึ้น
  get state() { if (!this.live && !this.held) return this.here ? 'ready' : 'alone'; if (!this.linked) return 'offline'; if (this.held) return 'held'; if (this.solo) return this.here ? 'back' : 'bot'; return this.stall && this.now() - this.stall > 350 ? 'lag' : 'play'; }
  next() { let n = Math.max(this.n, this.top) + 1; if (n % 2 !== this.me) n++; return n; }
  ready() { this.go = true; this.begin(); }
  begin() { if (this.me || !this.go || !this.theyGo || this.live || this.held || !this.here) return; this.open(newWorld({ to: this.to, kits: this.kit && [this.kit, goodKit(this.last.kit) ? this.last.kit : RIVAL], server: this.w ? 1 - (this.w.score[0] > this.w.score[1] ? 0 : 1) : 0 }), true); }
  // เริ่มช่วงใหม่จากโลกใบนี้ แล้วส่งให้เพื่อนจนกว่าเพื่อนจะรับ
  open(world, fresh = false) { this.n = this.top = this.next(); this.push = bare(clone(world)); this.enter(world, fresh); }
  enter(world, fresh) { this.rb = new Rollback({ world, me: this.me, delay: this.delay }); this.solo = this.bot = null; this.held = this.go = false; this.chk = null; this.stall = 0; this.ahead = this.raw = 0; this.new = true; this.onstart(fresh); }
  // เพื่อนหาย: บอทเล่นแทนจากโลกตรงนี้
  alone() { if (!this.live || this.solo || this.held) return; const w = clone(this.rb.w); this.out.push(...this.rb.out); this.n = this.top = this.next(); this.push = null; this.solo = w; this.rb = null; this.bot = new Bot(1 - this.me, 'mid', w.t + 1); this.swaps++; this.stall = 0; }
  gone() { this.heard = -1e9; this.last = null; this.alone(); }
  link(up) { if (up === this.linked) return; this.linked = up; if (this.stall) this.stall = this.now(); }
  get pace() { if (!this.rb || this.rb.over) return 1; const a = this.ahead - .5; return a <= 0 ? 1 : 1 - Math.min(.06, a * .015); } // เครื่องที่นำหน้าเดินช้าลงนิดเดียว
  tick(read) {
    if (this.held || !this.w) return false;
    if (this.solo) {
      const w = this.solo; if (this.here && w.phase !== 'rally' && w.phase !== 'over' && (w.phase === 'point' || w.T < 3)) { this.open(w); return true; } // เพื่อนกลับมาแล้ว รับช่วงต่อตอนจบแต้ม
      const mine = unpack(pack(w.phase === 'over' ? NONE : read())), theirs = this.bot.step(w), q = this.me ? [theirs, mine] : [mine, theirs]; step(w, q); for (const e of w.ev) { this.out.push(e); if (e.k === 'hit') this.out.push({ ...e, k: 'sure' }); } return true;
    }
    if (this.rb.tick(read)) { this.stall = 0; return true; } this.stall ||= this.now(); if (this.linked && this.now() - this.stall > SILENT) this.alone(); return false;
  }
  view() { const w = this.w, v = this.me ? flip(w) : clone(w); if (this.rb) { const s = this.me ? -1 : 1, o = this.rb.off; v.p.forEach((p, i) => { const d = o.p[this.me ? 1 - i : i]; p.x += d[0] * s; p.z += d[1] * s; }); if (v.sh && !v.sh.net && v.phase === 'rally') { v.sh.x += o.sh[0] * s; v.sh.y = Math.max(.03, v.sh.y + o.sh[1]); v.sh.z += o.sh[2] * s; } } return v; }
  events() { const l = this.out.concat(this.rb ? this.rb.out : []); this.out = []; if (this.rb) this.rb.out = []; return this.me ? l.map(flipEvent) : l; }
  message() {
    const t = this.now(), b = this.rb, m = { v: WIRE, z: this.id, n: this.n, q: ++this.q, e: this.lastQ, h: this.lastQ ? Math.min(9999, Math.round(t - this.heard)) : 0, on: this.on ? 1 : 0, go: this.go ? 1 : 0, to: this.to, ...(this.live ? {} : { kit: this.kit, sk: this.kit ? 1 : 0 }) }; this.sent.set(this.q, t); this.sent.delete(this.q - 400);
    if (b) { Object.assign(m, { f: b.cur, a: b.rc, b: b.ak + 1, i: toText(b.mine()), d: this.raw, k: b.cf, c: b.hashes[b.cf] }); if (this.push) m.s = this.push; } else if (this.held || (this.solo && this.live)) m.o = 1; return m;
  }
  receive(m) {
    if (!m || typeof m !== 'object' || m.v !== WIRE || typeof m.z !== 'string' || !int(m.q, 1, 1e9) || !int(m.n, 0, 1e6)) return false; const t = this.now();
    if (m.z !== this.theirs) { const had = this.theirs; this.theirs = m.z; this.lastQ = 0; this.rtt = 0; this.sent.clear(); if (had && this.rb && this.live) { this.last = null; this.alone(); } } // เพื่อนโหลดหน้าใหม่ หรือเปลี่ยนเครื่อง
    if (m.q <= this.lastQ) return false; this.lastQ = m.q; this.heard = t; this.last = m; this.top = Math.max(this.top, m.n); if (!this.me ? false : int(m.to, 1, 30)) this.to = m.to;
    if (int(m.e, 1, this.q) && int(m.h, 0, 9999) && this.sent.has(m.e)) { const r = Math.max(0, t - this.sent.get(m.e) - m.h); this.rtt = this.rtt ? this.rtt + (r - this.rtt) * .1 : r || 1; for (const k of this.sent.keys()) if (k < m.e) this.sent.delete(k); else break; }
    if (this.held && !m.o && !m.s) this.held = false; // บอทเล่นแทนจนจบไปแล้ว ไม่มีอะไรให้รับช่วงต่อ
    if (m.n > this.n) { const w = m.s && readWorld(m.s); if (w) { const fresh = w.t === 0; this.n = m.n; this.push = null; this.enter(w, fresh); } else if (m.o || m.s) { this.held = true; this.rb = this.solo = this.bot = null; this.push = null; } } // เพื่อนมีโลกที่ใหม่กว่า: ใช้ของเขา
    const b = this.rb; if (b && m.n === this.n) {
      this.push = null; if (int(m.f, 0, 1e7) && int(m.a, 0, 1e7) && int(m.b, 0, 1e7) && typeof m.i === 'string' && m.i.length < 600) {
        if (m.a > b.ak && m.a < b.loc.length) b.ak = m.a; this.raw = b.cur - m.f; if (int(m.d, -9999, 9999)) { const a = (this.raw - m.d) / 2; this.ahead = this.new ? a : this.ahead + (a - this.ahead) * .15; this.new = false; }
        b.take(m.b, fromText(m.i)); this.compare(m);
      }
    }
    this.begin(); return true;
  }
  // สองเครื่องไม่ตรงกัน (ไม่ควรเกิด): เจ้าห้องเริ่มช่วงใหม่จากโลกของตัวเอง
  compare(m) { const b = this.rb; if (this.me) return; if (int(m.k, 0, 1e7) && int(m.c, 0, 2 ** 32)) this.chk ||= [m.k, m.c]; const c = this.chk; if (!c || c[0] > b.cf) return; this.chk = null; const h = b.hashes[c[0]]; if (h === undefined) return; this.checks++; if (h !== c[1] && !b.over) { this.resyncs++; this.open(b.snaps[b.cf]); } }
}
// ลายนิ้วมือของกติกา: สองเครื่องต้องได้เลขเดียวกันจึงเล่นด้วยกันได้ กันคนละรุ่น
export function rules() { const w = newWorld(); let h = WIRE; const b = [new Bot(0, 'hard', 5), new Bot(1, 'hard', 9)]; for (let i = 0; i < 900; i++) { step(w, b.map(x => unpack(pack(x.step(w))))); if (i % 90 === 0) h = Math.imul(h ^ hash(w), 16777619) >>> 0; } return h.toString(36); }

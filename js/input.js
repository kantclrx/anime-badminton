// มือซ้าย: จอยเกิดตรงที่แตะ   มือขวา: สองปุ่ม แรง/นุ่ม ปัดบนปุ่ม = สไลซ์   คอม: WASD วิ่ง เมาส์ชี้จุดที่จะตี คลิกซ้ายแรง คลิกขวานุ่ม   หรือ J แรง K นุ่ม แล้วเล็งด้วย WASD (Shift = ชิดเส้น)   U/I สไลซ์
import { COURT } from './sim.js';
// ปุ่มทิศมีแค่กดหรือไม่กด ถ้าส่งค่าสุดขอบ การแตะทิศใกล้โดนลูกจะกลายเป็นการหลอกโดยไม่ตั้งใจและลูกออก จึงเล็งในเส้นไว้ก่อน
// นิ้วโป้งบนจอยคลาดง่ายกว่าเมาส์ จึงกันขอบไว้นิดเดียวตอนเล็ง (ไม่เกี่ยวกับการวิ่ง) ให้มือถือกับคอมสูสีกัน วัดด้วย tools/fair.mjs
export const STICKAIM = .92, KEYAIM = .72, cl = (v, a, b) => Math.max(a, Math.min(b, v));
const KEEP = 9; // กดก่อนเวลาได้ 9 ติ๊ก (0.15 วินาที)
export class Input {
  constructor(root) {
    this.x = this.y = 0; this.keys = new Set(); this.want = null; this.use = 0; this.slice = 0; this.stick = null; this.on = false; this.used = 'touch'; this.by = 'keys'; this.ptr = null; this.ground = null;
    const pad = root.querySelector('#pad'), base = root.querySelector('#stick'), nub = root.querySelector('#nub');
    pad.addEventListener('pointerdown', e => { if (this.stick) return; e.preventDefault(); this.used = e.pointerType === 'mouse' ? this.used : 'touch'; try { pad.setPointerCapture(e.pointerId); } catch { } this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; base.classList.add('on'); this.nub = nub; nub.style.transform = ''; });
    pad.addEventListener('pointermove', e => { const s = this.stick; if (!s || s.id !== e.pointerId) return; const R = 46; let dx = e.clientX - s.x, dy = e.clientY - s.y; const d = Math.hypot(dx, dy); if (d > R * 1.25) { s.x += dx * (1 - R * 1.25 / d); s.y += dy * (1 - R * 1.25 / d); base.style.left = s.x + 'px'; base.style.top = s.y + 'px'; dx = e.clientX - s.x; dy = e.clientY - s.y; } const k = Math.min(1, R / (Math.hypot(dx, dy) || 1)); nub.style.transform = `translate(${dx * k}px,${dy * k}px)`; const q = Math.hypot(dx, dy) / R; if (q < .18) { this.x = this.y = 0; } else { const m = Math.min(1, (q - .1) / .75) / (q * R); this.x = dx * m; this.y = dy * m; } });
    const up = e => { if (this.stick?.id === e.pointerId) { this.stick = null; this.x = this.y = 0; base.classList.remove('on'); base.style.left = base.style.top = ''; nub.style.transform = ''; } }; for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(k, up);
    for (const btn of ['hard', 'soft']) { const el = root.querySelector('#' + btn); let o = null;
      el.addEventListener('pointerdown', e => { e.preventDefault(); this.used = 'touch'; try { el.setPointerCapture(e.pointerId); } catch { } o = { id: e.pointerId, x: e.clientX }; this.press(btn); el.classList.add('on'); });
      el.addEventListener('pointermove', e => { if (o?.id === e.pointerId && Math.abs(e.clientX - o.x) > 24) { this.cut(Math.sign(e.clientX - o.x)); o.x = e.clientX; } });
      for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, e => { if (o?.id === e.pointerId) { o = null; el.classList.remove('on'); } }); }
    root.querySelectorAll('[data-use]').forEach(el => el.addEventListener('pointerdown', e => { e.preventDefault(); if (this.on) this.use = +el.dataset.use; }));
    addEventListener('keydown', e => { if (!this.on || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code; if (/^(Arrow|Space)/.test(k)) e.preventDefault(); if (this.keys.has(k)) return; this.keys.add(k); this.used = 'keys'; if (/^Key[JZKX]$/.test(k)) { this.by = 'keys'; this.press(k === 'KeyJ' || k === 'KeyZ' ? 'hard' : 'soft'); } if (k === 'KeyQ') this.use = 1; if (k === 'KeyE') this.use = 2; if (k === 'KeyR') this.use = 3; if (k === 'KeyU') this.cut(-1); if (k === 'KeyI') this.cut(1); });
    const cv = root.querySelector('#c'), at = e => { if (e.pointerType === 'mouse') this.ptr = { x: e.clientX, y: e.clientY }; }; addEventListener('pointermove', at);
    cv.addEventListener('pointerdown', e => { if (!this.on || e.pointerType !== 'mouse' || (e.button !== 0 && e.button !== 2)) return; e.preventDefault(); at(e); this.used = 'keys'; this.by = 'mouse'; this.press(e.button ? 'soft' : 'hard'); });
    cv.addEventListener('mousedown', e => { if (this.on && e.buttons === 3) { this.by = 'mouse'; this.press(e.button ? 'soft' : 'hard'); } }); // กดสองปุ่มซ้อนกัน เบราว์เซอร์ไม่ส่ง pointerdown ซ้ำ
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.clear()); addEventListener('contextmenu', e => { if (this.on) e.preventDefault(); });
  }
  press(b) { this.want = { b, t: KEEP }; this.onpress?.(b); }
  cut(s) { this.slice = s; this.st = 24; }
  clear() { this.keys.clear(); this.x = this.y = 0; this.want = null; this.use = 0; this.slice = 0; }
  // จุดที่เมาส์ชี้บนสนาม -> ค่าเล็งแบบเดียวกับจอย
  point(btn) {
    const g = this.ptr && this.ground?.(this.ptr.x, this.ptr.y); if (!g) return { x: 0, y: 0 }; const x = cl(g.x / (COURT.HW - .16), -1, 1), d = cl(-g.z, 0, COURT.HL);
    // ไล่หาแรงดันจอยที่ลูกจะลงใกล้จุดที่ชี้ที่สุด   ลูกนุ่มเกินกลางคอร์ต = โด่ง ใกล้กว่านั้น = หยอด
    const lo = btn !== 'soft' ? -1 : d > 3.8 ? -1 : -.2, hi = btn === 'soft' && d > 3.8 ? -.3 : 1; let y = 0, best = 99; for (let k = 0; k <= 30; k++) { const v = lo + (hi - lo) * k / 30, e = Math.abs((this.depth?.(btn, v) ?? 3.5 - v * 3) - d); if (e < best - 1e-6) { best = e; y = v; } } return { x, y };
  }
  // หนึ่งติ๊ก: คืนคำสั่งให้กติกา   sw = ท่าที่กำลังง้างอยู่ ใช้เช็กว่ากดติดแล้วหรือยัง   can = ตอนนี้กดแล้วจะง้างได้เลย
  read(sw, can) {
    const K = this.keys, h = (...c) => c.some(k => K.has(k)) ? 1 : 0; let x = this.x, y = this.y; const kx = h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft'), ky = h('KeyS', 'ArrowDown') - h('KeyW', 'ArrowUp'); if (kx || ky) { const l = Math.hypot(kx, ky); x = kx / l; y = ky / l; }
    if (this.used === 'keys' && (sw || (this.want && can))) { if (this.by === 'mouse') ({ x, y } = this.point(this.want?.b || sw.btn)); else { const m = h('ShiftLeft', 'ShiftRight') ? 1 : KEYAIM; x = kx * m; y = ky * m; } }
    if (this.used === 'touch' && (sw || (this.want && can))) { x = cl(x, -STICKAIM, STICKAIM); y = cl(y, -STICKAIM, STICKAIM); }
    const out = { x, y, hard: false, soft: false, slice: 0, use: this.use }; this.use = 0; if (this.want) { if (sw && sw.btn === this.want.b) this.want = null; else { out[this.want.b] = true; if (--this.want.t <= 0) this.want = null; } }
    if (this.slice) { out.slice = this.slice; if (--this.st <= 0) this.slice = 0; } return out;
  }
}

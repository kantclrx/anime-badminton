// มือซ้าย: จอยเกิดตรงที่แตะ   มือขวา: สองปุ่ม แรง/นุ่ม ปัดบนปุ่ม = สไลซ์   คีย์บอร์ด: WASD, J แรง, K นุ่ม, U/I สไลซ์
const KEEP = 9; // กดก่อนเวลาได้ 9 ติ๊ก (0.15 วินาที)
export class Input {
  constructor(root) {
    this.x = this.y = 0; this.keys = new Set(); this.want = null; this.slice = 0; this.stick = null; this.on = false; this.used = 'touch';
    const pad = root.querySelector('#pad'), base = root.querySelector('#stick'), nub = root.querySelector('#nub');
    pad.addEventListener('pointerdown', e => { if (this.stick) return; e.preventDefault(); this.used = e.pointerType === 'mouse' ? this.used : 'touch'; try { pad.setPointerCapture(e.pointerId); } catch { } this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; base.classList.add('on'); this.nub = nub; nub.style.transform = ''; });
    pad.addEventListener('pointermove', e => { const s = this.stick; if (!s || s.id !== e.pointerId) return; const R = 46; let dx = e.clientX - s.x, dy = e.clientY - s.y; const d = Math.hypot(dx, dy); if (d > R * 1.25) { s.x += dx * (1 - R * 1.25 / d); s.y += dy * (1 - R * 1.25 / d); base.style.left = s.x + 'px'; base.style.top = s.y + 'px'; dx = e.clientX - s.x; dy = e.clientY - s.y; } const k = Math.min(1, R / (Math.hypot(dx, dy) || 1)); nub.style.transform = `translate(${dx * k}px,${dy * k}px)`; const q = Math.hypot(dx, dy) / R; if (q < .18) { this.x = this.y = 0; } else { const m = Math.min(1, (q - .1) / .75) / (q * R); this.x = dx * m; this.y = dy * m; } });
    const up = e => { if (this.stick?.id === e.pointerId) { this.stick = null; this.x = this.y = 0; base.classList.remove('on'); base.style.left = base.style.top = ''; nub.style.transform = ''; } }; for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(k, up);
    for (const btn of ['hard', 'soft']) { const el = root.querySelector('#' + btn); let o = null;
      el.addEventListener('pointerdown', e => { e.preventDefault(); this.used = 'touch'; try { el.setPointerCapture(e.pointerId); } catch { } o = { id: e.pointerId, x: e.clientX }; this.press(btn); el.classList.add('on'); });
      el.addEventListener('pointermove', e => { if (o?.id === e.pointerId && Math.abs(e.clientX - o.x) > 24) { this.cut(Math.sign(e.clientX - o.x)); o.x = e.clientX; } });
      for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, e => { if (o?.id === e.pointerId) { o = null; el.classList.remove('on'); } }); }
    addEventListener('keydown', e => { if (!this.on || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code; if (/^(Arrow|Space)/.test(k)) e.preventDefault(); if (this.keys.has(k)) return; this.keys.add(k); this.used = 'keys'; if (k === 'KeyJ' || k === 'KeyZ') this.press('hard'); if (k === 'KeyK' || k === 'KeyX') this.press('soft'); if (k === 'KeyU') this.cut(-1); if (k === 'KeyI') this.cut(1); });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.clear()); addEventListener('contextmenu', e => { if (this.on) e.preventDefault(); });
  }
  press(b) { this.want = { b, t: KEEP }; this.onpress?.(b); }
  cut(s) { this.slice = s; this.st = 24; }
  clear() { this.keys.clear(); this.x = this.y = 0; this.want = null; this.slice = 0; }
  // หนึ่งติ๊ก: คืนคำสั่งให้กติกา   sw = ท่าที่กำลังง้างอยู่ ใช้เช็กว่ากดติดแล้วหรือยัง
  read(sw) {
    const K = this.keys, h = (...c) => c.some(k => K.has(k)) ? 1 : 0; let x = this.x, y = this.y; const kx = h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft'), ky = h('KeyS', 'ArrowDown') - h('KeyW', 'ArrowUp'); if (kx || ky) { const l = Math.hypot(kx, ky); x = kx / l; y = ky / l; }
    const out = { x, y, hard: false, soft: false, slice: 0 }; if (this.want) { if (sw && sw.btn === this.want.b) this.want = null; else { out[this.want.b] = true; if (--this.want.t <= 0) this.want = null; } }
    if (this.slice) { out.slice = this.slice; if (--this.st <= 0) this.slice = 0; } return out;
  }
}

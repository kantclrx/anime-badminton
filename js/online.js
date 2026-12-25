// ห้องเล่นกับเพื่อน: เข้าห้อง เลือกที่นั่ง หน้ารอ ข้อความบอกสถานะ   ตัวเน็ตจริงอยู่ใน net.js ท่อส่งอยู่ใน webroom.js
import { Duel, rules } from './net.js';
import { findRelay, newName } from './webroom.js';
import { SKILLS, goodKit } from './skills.js';
const $ = s => document.querySelector(s), OLD = 3000;
let relay = null, look = null, VER = '';
const seatKey = n => 'bd-seat:' + n, recall = n => { try { return sessionStorage.getItem(seatKey(n)); } catch { return null; } }, keep = (n, v) => { try { sessionStorage.setItem(seatKey(n), v); } catch { } };
const WHY = { crowd: 'This room is full.', twin: 'This match is open in another tab.', bad: 'This link does not work. Ask for a new one.', limit: 'Online play has hit today\'s free limit. It resets at 7:00 in Thailand.', down: 'Could not connect. Check your internet and try again.' };

export class Online {
  static can() { return look ||= findRelay().then(r => { relay = r; return !!r; }); }
  static linked() { return location.hash.match(/^#r=([a-z2-9]{10})$/)?.[1] || ''; }
  constructor(o) {
    Object.assign(this, o); VER ||= rules(); this.made = !o.name || recall(o.name) === '0'; this.name = o.name || newName(); this.room = null; this.seat = this.made ? 0 : null; this.friend = ''; this.menu = false; this.error = ''; this.since = 0; this.sentAt = -1e9; this.full = false; this.other = false; this.live = true; this.met = false;
    history.replaceState(null, '', location.pathname + location.search + '#r=' + this.name); this.duel = this.seat === 0 ? this.fresh(0) : null; if (this.made) keep(this.name, '0');
    const share = () => { const d = { title: 'Badminton', text: 'Play me at badminton!', url: this.url }; if (navigator.share) navigator.share(d).catch(() => { }); else this.copy(); };
    $('#share').onclick = share; $('#copyLink').onclick = () => this.copy(); $('#ready').onclick = () => this.ready();
    this.seen = () => this.awake(); document.addEventListener('visibilitychange', this.seen); this.awake();
    this.timer = setInterval(() => this.pulse(), 100); this.paint(); relay.join(this.name).then(r => { if (!this.live) return r.leave(); this.room = r; this.since = performance.now(); const bad = e => this.fail(e.code); r.onPeers(() => this.hear(), bad); r.onConnection(up => { if (up) this.since = performance.now(); this.up = up; this.duel?.link(up); }, bad); }, e => this.fail(e.code));
  }
  // openExternalBrowser: ให้ LINE เปิดในเบราว์เซอร์จริง
  get url() { return `${location.origin}${location.pathname}?openExternalBrowser=1#r=${this.name}`; }
  async copy() { try { await navigator.clipboard.writeText(this.url); this.said = 'Link copied. Paste it to your friend.'; } catch { this.said = this.url; } this.paint(); }
  fail(code) { this.error = WHY[code] || WHY.down; this.room = null; if (this.mode() === 'play') { this.show('room'); } this.paint(); }
  fresh(me) { const d = new Duel({ me, to: this.to, kit: me || this.skills() ? this.kit() : null }); d.onstart = f => { this.met = true; if (f || this.mode() !== 'play') this.begin(d); }; d.link(!!this.up || !this.room); return d; }
  // เปลี่ยนสกิลได้จนกว่าแมตช์จะเริ่ม และระหว่างแมตช์   เปิดหรือปิดเป็นของเจ้าห้อง
  setKit() { const d = this.duel; if (!d) return; d.kit = d.me || this.skills() ? this.kit() : null; this.paint(); }
  get host() { return this.seat === 0; }
  get rivalKit() { const k = this.duel?.here && this.duel.last?.kit; return goodKit(k) ? k.map(id => SKILLS[id].name).join(', ') : ''; }
  setTo(n) { this.to = n; if (this.duel && !this.duel.me) this.duel.to = n; }
  // นั่งรอเพื่อนโดยไม่แตะจอ มือถือจะดับจอเองแล้วหลุดจากห้อง   ขอให้จอเปิดค้างไว้ เครื่องไม่ให้ก็เล่นต่อได้ตามปกติ
  awake() {
    if (!this.live || document.hidden || this.lock || !navigator.wakeLock) return; this.lock = 'asking';
    navigator.wakeLock.request('screen').then(l => { if (!this.live) return l.release(); this.lock = l; l.addEventListener('release', () => { this.lock = null; }); }, () => { this.lock = null; });
  }
  ready() { this.awake(); this.duel?.ready(); this.paint(); }
  leave() { this.live = false; document.removeEventListener('visibilitychange', this.seen); this.lock?.release?.(); clearInterval(this.timer); this.room?.leave(); this.room = null; history.replaceState(null, '', location.pathname + location.search); }
  // ที่นั่ง 0 = คนสร้างห้อง 1 = เพื่อน   มาจากลิงก์ก็นั่งที่ว่าง ที่ของคนที่หายไปเกิน 3 วินาทีถือว่าว่าง
  sit() {
    const t = performance.now(), me = this.room.peers().find(p => p.isMe)?.peer || '', near = this.room.peers().filter(p => !p.isMe && t - p.updatedAt < OLD && Number.isInteger(p.presence.r));
    const rival = this.seat !== null && near.some(p => p.presence.r === this.seat && p.peer < me); if (this.seat !== null && !rival) return;
    if (t - this.since < 900) return; const has = r => near.some(p => p.presence.r === r), s = !has(1) ? 1 : !has(0) ? 0 : -1; this.full = s < 0; if (s < 0) { this.seat = null; this.duel = null; return; } this.seat = s; keep(this.name, String(s)); this.duel = this.fresh(s); this.friend = '';
  }
  hear() {
    if (!this.room || !this.duel) return; const all = this.room.peers().filter(p => !p.isMe && p.presence.r === 1 - this.seat).sort((a, b) => b.updatedAt - a.updatedAt), f = all[0];
    if (!f) { if (this.friend) { this.friend = ''; this.duel.gone(); } return; } if (f.presence.v !== VER) { this.other = true; return; } this.other = false; this.friend = f.peer; if (f.presence.m) this.duel.receive(f.presence.m);
  }
  // เรียกทุกเฟรม และทุก 0.1 วินาทีเผื่อหน้าไม่ได้วาด
  pulse() {
    if (!this.live) return; const t = performance.now(); if (this.room) { this.sit(); if (this.duel) { this.duel.on = !document.hidden; if (t - this.sentAt > (this.duel.live ? 30 : 180)) { this.sentAt = t; this.room.presence({ r: this.seat, v: VER, m: this.duel.message() }).catch(() => { }); } } else if (t - this.sentAt > 900) { this.sentAt = t; this.room.presence({ r: null }).catch(() => { }); } }
    if (t - (this.painted || 0) > 200) this.paint();
  }
  report() { const d = this.duel, s = d.rb?.stats || {}; return `Ping: ${d.rtt.toFixed(0)} ms · waits: ${((s.stallTicks || 0) / 60).toFixed(1)}s · corrections: ${s.backs || 0} (deepest ${s.deep || 0}) · bot stand-ins: ${d.swaps} · repairs: ${d.resyncs}`; }
  paint() {
    this.painted = performance.now(); const d = this.duel, st = d?.state, mode = this.mode(), here = d?.here, set = (e, v) => { if (e.textContent !== v) e.textContent = v; };
    if (mode === 'play' && d?.w || st === 'held') {
      const e = $('#net'), ms = Math.round(d.rtt), say = { lag: 'Waiting for your friend...', offline: 'You lost connection. Reconnecting...', bot: 'Friend dropped. A bot is filling in.', back: 'Friend is back after this point.', held: 'Reconnected. You take over after this point.' }[st];
      if (mode === 'play') { e.hidden = false; e.classList.toggle('big', !!say); set(e, say || `${ms} ms`); set($('#foeName'), d.solo ? 'BOT' : 'FRIEND'); }
    }
    if (mode === 'play' && d && !d.w && !d.held) this.show('room'); // กลับมาแล้วแมตช์จบไปแล้ว
    if (mode === 'end' && d) { const off = d.go || !here; $('#again').disabled = off; set($('#again'), !here ? 'Your friend is not here' : d.go ? 'Waiting for your friend...' : d.theyGo ? 'One more (they are ready)' : 'One more'); }
    const host = this.seat === 0; $('#share').hidden = !!here || !!this.error || !host; $('#copyLink').hidden = !!here || !!this.error || !host; $('#roomTo').hidden = !host || !!this.error; const on = !!(host ? d?.kit : here && d?.last?.sk); $('#roomSk').hidden = !host || !!this.error; $('#roomKit').hidden = !on || !!this.error; $('#ready').hidden = !here || !!this.error || st === 'held'; $('#ready').disabled = !!d?.go; set($('#ready'), d?.go ? 'Waiting for your friend...' : 'Ready');
    set($('#roomMsg'), this.error || (this.other ? 'You two have different versions. Both of you should reload the page.' : this.full ? 'This room is full.' : !this.room || !d ? 'Connecting...' : st === 'held' ? 'Match found. You get back in after this point.' : here ? (d.go ? 'You are ready.' : d.theyGo ? 'Your friend is ready!' : 'Your friend is here!') : this.said || (host ? 'Send the link, then wait here.' : 'Waiting for your friend...')));
    set($('#roomTip'), this.error || this.full ? '' : here ? `First to ${d.to}. ${on ? `Skills are on. They carry ${this.rivalKit || '...'}.` : 'Skills are off.'} Press Ready to start.` : host ? 'No sign-up. They open the link and you both press Ready.' : 'Keep this page open.');
  }
}

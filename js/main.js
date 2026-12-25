// ตัวต่อทุกอย่างเข้าด้วยกัน: นาฬิกา 60 ครั้งต่อวินาที, ภาพ, ปุ่ม, ป้ายบอกเหตุผล, หน้าจอ
import { newWorld, step, hidden, ready, plan, quality, fakeOf, riskOf, sideOf, serverOf, NAMES, T, DT, NONE } from './sim.js';
import { pathOf, fly } from './flight.js';
import { Bot, Coach, LEVELS } from './bot.js';
import { rest } from './assist.js';
import { makeScene } from './scene.js';
import { Fighter, LOOKS, loadBody } from './rig.js';
import { Input } from './input.js';
import { sfx, wake, sleep, setSound } from './sound.js';
import { Online } from './online.js';
import { SKILLS, ICON, BASIC, ULTS, MINE, RIVAL, goodKit } from './skills.js';
const $ = s => document.querySelector(s), canvas = $('#c'), sc = makeScene(canvas), input = new Input(document);
// ทั้งสองคนยืนตรงสูงราว 1.8 เมตร เทียบกับเน็ต 1.55 เมตรและสนามขนาดจริง   ความชัดของคู่แข่งมาจากมุมกล้อง ไม่ใช่การขยายตัว
try { await loadBody(); $('#load').remove(); } catch (e) { $('#load').textContent = 'Could not load the players. Check your connection and reload.'; throw e; }
const rigs = [new Fighter(sc.S, LOOKS.me, 1), new Fighter(sc.S, LOOKS.rival, 1.01)];
const save = { get(k, d) { try { return localStorage.getItem('bd1.' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('bd1.' + k, v); } catch { } } };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let mode = 'menu', w, bots, prev, level = save.get('lv', 'easy'), to = +save.get('to', 11), sound = save.get('snd', '1') === '1', acc = 0, last = 0, clock = 0, slow = 0, stat, shots, goal = 0, got = 0, seed = Date.now() % 1e6 | 0, whyT = 0, still = 0;
// ตัวทดลองขั้นที่ 3: ปิดเป็นค่าเริ่มต้น
let past = (() => { try { const p = JSON.parse(save.get('past', '[]')); return Array.isArray(p) ? p.filter(x => typeof x === 'string').slice(0, 5) : []; } catch { return []; } })();
let skills = save.get('sk', '0') === '1', kit = (() => { try { const k = JSON.parse(save.get('kit', '')); return goodKit(k) ? k : MINE; } catch { return MINE; } })(), cut = null;

/* ---------- ข้อความ ---------- */
const side = (i, x) => { const v = i ? -x : x; return Math.abs(v) < .3 ? '' : v > 0 ? ' right' : ' left'; };
const shown = (i, s) => (s.btn === 'hard' ? 'HARD' : s.y < -.25 ? 'SOFT deep' : 'SOFT') + side(i, s.x);
const real = e => (NAMES[e.kind]) + side(e.i, e.ax ?? 0);
function pop(txt, x, y, z, color, xl) { const [l, t] = sc.toScreen(x, y, z), d = document.createElement('div'); $('#pops').textContent = ''; d.className = 'pop' + (xl ? ' xl' : ''); d.textContent = txt; d.style.cssText = `left:${Math.max(16, Math.min(84, l))}%;top:${Math.max(17, Math.min(88, t))}%;color:${color}`; $('#pops').append(d); setTimeout(() => d.remove(), 960); }
function why(title, text, color, sec = 1.9) { $('#pops').textContent = ''; const e = $('#why'); e.hidden = false; e.style.setProperty('--c', color); e.children[0].textContent = title; e.children[1].textContent = text; e.children[1].hidden = !text; whyT = sec; }

/* ---------- เริ่มและจบ ---------- */
const show = id => { for (const s of ['menu', 'room', 'kit', 'stop', 'end']) $('#' + s).hidden = s !== id; $('#hud').hidden = mode === 'menu'; input.on = mode === 'play' || mode === 'practice'; };
let drill = false; // ด่านฝึกสกิล
let net = null; // การเล่นกับเพื่อน   null = เล่นในเครื่องนี้
function begin(m, duel) {
  if (net && !duel) { net.leave(); net = null; } $('#net').hidden = true;
  mode = m; w = duel ? duel.view() : newWorld({ to: m === 'menu' ? 99 : to, server: 0, practice: m === 'practice', kits: m === 'practice' && drill ? [kit, ['twin', 'swerve', 'vanish']] : skills && m === 'play' ? [kit, RIVAL] : null }); seed = (seed * 48271 + 11) % 2147483647;
  bots = duel ? [null, null] : m === 'menu' ? [new Bot(0, 'hard', seed), new Bot(1, 'hard', seed + 1)] : [null, m === 'practice' ? new Coach(1, seed) : new Bot(1, level, seed)];
  if (m !== 'menu' && new URLSearchParams(location.search).has('auto')) bots[0] = new Bot(0, 'mid', seed + 7);
  stat = { fake: 0, fakeWin: 0, fooled: 0, read: 0, long: 0, smash: 0, mine: 0, t: 0, frames: 0, slowF: 0, worst: 0, start: performance.now() }; shots = []; prev = null; acc = 0; slow = 0; whyT = 0; $('#why').hidden = true; $('#pops').textContent = ''; for (const r of rigs) { r.mood = ''; r.hit = null; } input.clear();
  $('#goal').hidden = m !== 'practice'; $('#goal').classList.toggle('vs', m === 'play'); $('#score').hidden = $('#stFoe').hidden = m === 'practice'; $('#foeName').textContent = duel ? 'FRIEND' : (LEVELS[level]?.name || '') + ' bot'; goal = got = 0; if (m === 'practice') { goals = drill ? drills() : GOALS; goalText(); } cut = null; $('#cut').hidden = true; hudKeys(); show(m === 'menu' ? 'menu' : ''); hud(); dress();
  if (m === 'play') pop(`First to ${w.to}`, 0, 2.4, 0, '#ffcf3d', true);
}
const svg = id => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[id]}</svg>`;
// ปุ่มสกิลของเรา และบอกก่อนแข่งว่าเขาพกอะไร
function dress() {
  const k = w.p[0].kit; $('#skills').hidden = !k; if (!k) return; document.querySelectorAll('.sk').forEach((b, i) => { b.innerHTML = svg(k[i]) + `<kbd>${'QER'[i]}</kbd>`; b.style.setProperty('--c', SKILLS[k[i]].color); b.setAttribute('aria-label', SKILLS[k[i]].name); }); glow();
  const g = $('#goal'), f = w.p[1].kit; if (f && mode === 'play') { g.hidden = false; g.children[0].textContent = 'They carry'; g.children[1].textContent = f.map(id => SKILLS[id].name).join(', '); }
}
function gauges() { const p = w.p[0]; if (!p.kit) return; document.querySelectorAll('.sk').forEach((b, i) => { const S = SKILLS[p.kit[i]], v = Math.min(100, (S.ult ? p.ug : p.en) / S.cost * 100); b.style.setProperty('--k', v.toFixed(0)); b.classList.toggle('rdy', ready(p, i + 1)); b.classList.toggle('used', !S.ult && !!p.did); b.classList.toggle('on', p.arm === i + 1 || (p.kit[i] === 'eye' && p.eye > 0) || (p.kit[i] === 'tempo' && p.tempo > 0)); }); }
const hudKeys = () => { const k = input.used === 'keys'; $('#hud').classList.toggle('keysmode', k); $('#keys').hidden = !k; $('#game').classList.toggle('pc', k); };
const GOALS = [
  ['Get it over the net', 'Press HARD or SOFT while the shuttle is coming. No need to run.', 4, e => e.k === 'hit' && e.i === 0 && !e.kind.startsWith('serve')],
  ['Smash', 'When it comes high, press HARD. Earlier = stronger. No need to hold.', 2, e => e.k === 'hit' && e.i === 0 && e.kind === 'smash'],
  ['Drop shot', 'Press SOFT and aim left or right. Do not push up.', 2, e => e.k === 'hit' && e.i === 0 && (e.kind === 'drop' || e.kind === 'net')],
  ['Fool the coach', 'Press HARD and hold left. When the ring at your feet turns yellow, flick right.', 2, e => e.k === 'trip' && e.i === 1 && e.fake],
];
// ด่านฝึกสกิล: ใช้ของตัวเองให้เป็นก่อน แล้วหัดรับลูกหลอกทุกแบบ   พลังเต็มตลอด
const by = id => e => e.k === 'hit' && e.i === 0 && e.skill === id, back = id => e => e.k === 'hit' && e.i === 0 && last_[1]?.skill === id;
const USE = {
  twin: ['Press the glowing button while you swing: a fake shuttle flies the other way.', 2, by('twin')], swerve: ['Press the glowing button while you swing: the shuttle bends to your aim.', 2, by('swerve')], vanish: ['Press the glowing button while you swing: they lose sight of it.', 1, by('vanish')],
  step: ['The coach tries to fool you. Press the glowing button when you go the wrong way, or to push off early.', 2, e => e.k === 'skill' && e.id === 'step'], eye: ['Press the glowing button before they hit. A gold ring shows where it lands.', 2, e => e.k === 'skill' && e.i === 0 && e.id === 'eye'], tempo: ['Press the glowing button in a rally. Then feint: they see it late.', 1, e => e.k === 'ult' && e.i === 0 && e.id === 'tempo'] };
const BACK = { twin: 'Two shuttles come. Look at the floor: only the real one has a shadow.', swerve: 'It bends in the air. Wait, then run.', vanish: 'It disappears. Follow its shadow on the floor.' };
const drills = () => [...kit.map(id => [`Use ${SKILLS[id].name}`, USE[id][0], USE[id][1], USE[id][2], id]), ...Object.keys(BACK).map(id => [`Return ${SKILLS[id].name}`, BACK[id], 2, back(id), null, id])];
let goals = GOALS; const glow = () => document.querySelectorAll('.sk').forEach((b, i) => b.classList.toggle('want', mode === 'practice' && drill && kit[i] === goals[goal][4]));
function goalText() { const g = goals[goal]; if (drill) { bots[1].want = g[5] || ''; bots[1].trick = g[4] === 'step'; glow(); } const e = $('#goal'); e.children[0].textContent = `${goal + 1}/${goals.length} ${g[0]} (${got}/${g[2]})`; e.children[1].textContent = g[1]; }
function finish(team) {
  const me = team === 0, m = (performance.now() - stat.start) / 60000; mode = 'end'; rigs[0].mood = me ? 'win' : 'lose'; rigs[1].mood = me ? 'lose' : 'win'; sfx.over(me);
  const fps = stat.frames / (stat.t || 1), rows = [['Feints that worked', `${stat.fakeWin} of ${stat.fake}`], ['Times fooled', `${stat.fooled}`], ['Feints you read', `${stat.read}`], ['Longest rally', `${stat.long} shots`], ['Points from smashes', `${stat.smash}`], ['Time', `${m.toFixed(1)} min`], ['Frame rate', `${fps.toFixed(0)} fps`]];
  $('#endT').textContent = `${me ? 'You win' : 'You lose'} ${w.score[0]}–${w.score[1]}`; const tb = $('#endS'); tb.textContent = ''; for (const r of rows) { const tr = tb.insertRow(); for (const c of r) tr.insertCell().textContent = c; }
  stat.text = [`Badminton ${w.p[0].kit ? 'skills' : 'no skills'} · ${net ? 'friend' : `${LEVELS[level].name} bot`} · ${me ? 'Win' : 'Loss'} ${w.score.join('–')}`, ...rows.map(r => r.join(': ')), ...(w.p[0].kit ? [`Skills: ${w.p[0].kit.join(', ')} against ${w.p[1].kit?.join(', ')}`] : []), ...(net ? [net.report()] : []), `Frames under 40 fps: ${(stat.slowF / (stat.frames || 1) * 100).toFixed(1)}% · screen ${innerWidth}x${innerHeight} · sharpness ${ratio}`, `Points won by: ${shots.filter(s => !s[0]).map(s => s[1]).join(', ') || '-'}`, `Points lost to: ${shots.filter(s => s[0]).map(s => s[1]).join(', ') || '-'}`].join('\n');
  past = [stat.text, ...past].slice(0, 5); save.set('past', JSON.stringify(past)); $('#lastR').hidden = false; $('#endKit').hidden = !w.p[0].kit;
  $('#copyMsg').textContent = ''; setTimeout(() => { if (mode === 'end') { show('end'); if (net) net.paint(); } }, 1700); $('#again').textContent = 'One more'; $('#home').textContent = net ? 'Leave' : 'Change level'; input.on = false;
}
function hud() { if (!w) return; $('#sMe').textContent = w.score[0]; $('#sFoe').textContent = w.score[1]; $('#boxMe').classList.toggle('sv', w.server === 0); $('#boxFoe').classList.toggle('sv', w.server === 1); }

/* ---------- เหตุการณ์จากกติกา ---------- */
let foul = null; // ครั้งล่าสุดที่มีคนโดนหลอกในแต้มนี้
function events() {
  const live = mode !== 'menu'; for (const e of w.ev) {
    if (e.k === 'serve') { foul = null; if (live) { hud(); for (const r of rigs) r.mood = ''; if (e.team === 0) why('Your serve', 'HARD = long, SOFT = short, stick = left / right', '#ffcf3d', 2.4); } }
    if (e.k === 'hit') {
      sc.shot(e.kind, e.power, e.slice, e.skill && e.skill !== 'vanish' ? SKILLS[e.skill].color : ''); sc.hit(e); if (mode === 'play') $('#goal').hidden = true; rigs[e.i].swing(e); if (live) sfx.hit(e.kind, e.power, e.i === 1); if (!live) continue;
      last_[e.i] = e; const p = w.p[e.i]; if (e.kind === 'smash' && e.power > .8) pop('SMASH!', e.x, e.h + .5, e.z, '#ff7a3c', e.i === 0); if (e.i === 0) { if (e.late) pop('Too late', p.x, 0, p.z + 1.1, '#ffffff'); else if (e.kind === 'weak') pop('Weak shot', p.x, 0, p.z + 1.1, '#ffffff'); if (e.fake) stat.fake++; try { navigator.vibrate?.(e.kind === 'smash' ? 28 : 12); } catch { } }
    }
    if (e.k === 'sure') { const o = last_[e.i]; last_[e.i] = e; if (o && o.kind !== e.kind) sc.shot(e.kind, e.power, e.slice, e.skill && e.skill !== 'vanish' ? SKILLS[e.skill].color : ''); } // ผลจริงหลังปุ่มของเพื่อนมาครบ
    if (e.k === 'trip') { const p = w.p[e.i]; sc.dust(p.x, p.z, 5); if (!live) continue; if (e.fake) { foul = { i: e.i, e: last_[e.by] }; if (!calm && !net) slow = .32; if (e.i === 0) { stat.fooled++; pop('FOOLED!', p.x, 0, p.z + 1.1, '#ff6b81', true); sfx.fooled(); } else { stat.fakeWin++; pop('GOT THEM!', p.x, 2.9, p.z, '#ffcf3d', true); sfx.fool(); } } else if (e.i === 0) pop('Wrong way', p.x, 0, p.z + 1.1, '#ffffff'); }
    if (e.k === 'read' && live) { const p = w.p[e.i]; if (e.i === 0) { stat.read++; pop('READ IT!', p.x, 0, p.z + 1.1, '#8df06a'); sfx.read(); } else pop('They read it', p.x, 2.9, p.z, '#ffffff'); }
    if (e.k === 'skill' && live) { const S = SKILLS[e.id], p = w.p[e.i]; pop(S.name + '!', p.x, e.i ? 2.9 : 0, p.z + (e.i ? 0 : 1.1), S.color, e.i === 0); sfx.skill(); if (e.id === 'step') sc.dust(p.x, p.z, 8, S.color); }
    if (e.k === 'ult' && live) { const S = SKILLS[e.id], c = $('#cut'); cut = { i: e.i, t: 0, n: e.ticks / 60, color: S.color }; c.style.setProperty('--c', S.color); c.classList.toggle('foe', e.i === 1); c.querySelector('b').textContent = S.name; c.querySelector('span').textContent = e.i ? S.beat : S.text; $('#pops').textContent = ''; $('#why').hidden = true; sfx.ult(); }
    if (e.k === 'miss' && live && e.i === 0) pop('Out of reach', w.p[0].x, 0, w.p[0].z + 1.1, '#ffffff');
    if (e.k === 'net' && live) sfx.net(); if (e.k === 'land') { sc.dust(e.x, e.z, 6, '#ffffff'); if (live) sfx.land(); }
    if (e.k === 'point' && live) {
      const me = e.team === 0, h = last_[e.by]; stat.long = Math.max(stat.long, e.hits); if (me && e.why === 'in') { stat.mine++; if (e.kind === 'smash') stat.smash++; } shots.push([e.team, (foul && foul.i !== e.team ? 'feint + ' : '') + (e.why === 'in' ? NAMES[e.kind] : e.why === 'out' ? 'out' : 'net')]);
      let t = me ? 'Your point' : 'Their point', d = ''; if (e.why === 'in') { if (foul && foul.i !== e.team && foul.e) d = me ? `You showed ${shown(0, foul.e.seen)}, then played a ${real(foul.e)}. They went the wrong way.` : `They showed ${shown(1, foul.e.seen)}, then played a ${real(foul.e)}.`; else d = `${me ? 'Your' : 'Their'} ${NAMES[e.kind]} landed in.`; }
      else { const who = e.by === 0 ? 'You' : 'They', bad = h && h.fake ? 'The feint cost control.' : h && h.power < .4 && !e.kind.startsWith('serve') ? 'The swing was rushed.' : ''; d = `${who} hit it ${e.why === 'out' ? 'out' : 'into the net'}.${bad ? ' ' + bad : ''}`; }
      why(mode === 'practice' ? (me ? 'It landed!' : 'Try again') : t, d, me ? '#ffcf3d' : '#ff8a9a', 1.7); sfx.point(me); hud();
    }
    if (e.k === 'over' && live) finish(e.team);
    if (mode === 'practice' && goals[goal][3](e)) { if (++got >= goals[goal][2]) { got = 0; pop('Nice!', w.p[0].x, 2.6, w.p[0].z, '#8df06a', true); sfx.read(); if (++goal >= goals.length) { goal = goals.length - 1; if (drill) { mode = 'pass'; skills = true; save.set('sk', '1'); kitUi(); setTimeout(() => { begin('menu'); openKit('menu'); }, 1500); return; } save.set('done', '1'); level = 'easy'; mode = 'pass'; setTimeout(() => { begin('play'); }, 1500); return; } } goalText(); }
  }
}
const last_ = [null, null];

/* ---------- ลูป ---------- */
const snap = () => ({ p: w.p.map(p => ({ x: p.x, z: p.z })), sh: w.sh && { x: w.sh.x, y: w.sh.y, z: w.sh.z }, o: w.sh?.o });
// อ่านปุ่มของเราจากโลกที่เห็นบนจอ (เราเป็นคนที่ 0 เสมอ)
const pilot = new URLSearchParams(location.search).has('auto') ? new Bot(0, 'mid', seed) : null; // ไว้ทดสอบ
const hands = p => mode === 'end' || net?.menu || w.cut ? NONE : pilot ? pilot.step(w) : rest(w, 0, input.read(p.sw, !p.off && (w.phase === 'serve' ? w.server === 0 && w.T > 24 : w.phase === 'rally' && w.last === 1 && !w.sh.net)), memo);
function tickNet() { const old = snap(); if (!net.duel?.tick(() => mine = hands(w.p[0]))) return false; prev = old; w = net.duel.view(); w.ev = net.duel.events(); events(); return true; }
function tick() { if (net && mode !== 'menu') return tickNet(); // หลังหน้ารอยังเป็นบอทเล่นกันให้ดู
  prev = snap(); const inp = w.p.map((p, i) => bots[i] ? bots[i].step(w) : hands(p)); mine = inp[0]; if (mode === 'practice') { w.p[0].st = 100; if (drill) for (const p of w.p) { p.en = p.ug = 100; p.did = 0; } } step(w, inp); events(); return true; }
const memo = {}; let mine = NONE, ratio = 1;
const mix = (a, b, k) => a + (b - a) * k;
function draw(k, dt) {
  const real = dt; if (w.cut) dt = 0; // ภาพตัดเข้าท่า: ทุกอย่างในสนามหยุด
  const P = prev || snap(), live = mode !== 'menu', left_ = p => p.sw?.m && w.sh ? p.sw.m.j - w.sh.n + 1 - k : 99, ball = w.sh && w.phase !== 'over' ? w.sh : null;
  for (let i = 0; i < 2; i++) { const p = w.p[i], foe = w.p[1 - i], serving = w.phase === 'serve' && p.team === w.server; if (w.phase === 'rally' && left_(foe) < 1.6 || w.phase === 'serve' && foe.sw?.t > 13) rigs[i].split(); if (!w.cut) rigs[i].update({ ...p, x: mix(P.p[i].x, p.x, k), z: mix(P.p[i].z, p.z, k), left: left_(p), coming: w.phase === 'rally' && w.last !== p.team, guard: w.phase === 'rally' && w.last === p.team && !!foe.sw?.m && foe.sw.t > 4 && foe.sw.seen.btn === 'hard' && foe.sw.m.y > 1.85, ball, serving, hold: serving ? w.sh : null }, sideOf(p), dt, clock); }
  const sh = w.sh, a = P.sh && P.o === sh?.o ? P.sh : sh, veil = live && w.phase === 'rally' && w.last === 1 && hidden(sh, w.p[0]); sc.bird(sh && (w.phase !== 'serve' || w.T > 2) ? { x: mix(a.x, sh.x, k), y: mix(a.y, sh.y, k), z: mix(a.z, sh.z, k) } : null, sh, dt, w.phase === 'rally' || (w.phase === 'point' && sh?.y > .05), veil && sh.skill === 'vanish');
  // ลูกเงา: เห็นเหมือนของจริงจนความจริงเปิดเผย   คนตีเห็นจางๆ ว่าอันไหนปลอม
  if (sh?.skill === 'twin' && sh.n < sh.end && w.phase === 'rally') { const q = pathOf(sh.lie), a = q[Math.max(0, sh.n - 1)] || q[0], b = q[Math.min(sh.n, q.length - 1)], t = { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k) }; sc.ghost(t, { x: b.x - a.x, y: b.y - a.y + 1e-4, z: b.z - a.z }, Math.min(1, (sh.end - sh.n) / 5) * (veil ? 1 : .35)); } else sc.ghost(null);
  // วงบนพื้น
  const O = (o, x, z, op, color, s = 1) => { o.material.opacity = op; o.visible = op > .01; if (!o.visible) return; o.position.x = x; o.position.z = z; if (color) o.material.color.set(color); o.scale.setScalar(s); };
  const me = w.p[0], X = mix(P.p[0].x, me.x, k), Z = mix(P.p[0].z, me.z, k), coming = live && w.phase === 'rally' && w.last === 1 && !sh.net, sw = me.sw; let left = 99;
  // วงจุดตก: ลูกสกิลบอกเท่าที่ตาเห็น คือ Twin = สองวง  Swerve = จุดที่ดูเหมือนจะไป  Vanish = ไม่มีวง   Hawk Eye เห็นทันที
  const gold = me.eye === 2; O(sc.landB, 0, 0, 0); O(sc.landB2, 0, 0, 0);
  if (coming && veil && sh.skill === 'vanish') { O(land, 0, 0, 0); O(land2, 0, 0, 0); }
  else if (coming && veil && sh.skill === 'swerve') { const q = { ...sh, c: 0 }; let n = 0; while (q.y > .03 && n++ < 300) fly(q); O(land, q.x, q.z, sh.n > 8 ? .95 : 0, '#ffe14d'); O(land2, q.x, q.z, sh.n > 8 ? .5 : 0, null, .32 + n / 60 * .8); }
  else if (coming && (sh.n > 8 || gold)) {
    if (veil && sh.skill === 'twin') { const q = pathOf(sh.lie), e = q.at(-1); O(sc.landB, e.x, e.z, .95); O(sc.landB2, e.x, e.z, .5, null, .32 + Math.max(0, q.length - sh.n) / 60 * .8); } const e = pathOf(sh.o).at(-1); O(land, e.x, e.z, .95, Math.abs(e.x) > 2.63 || Math.abs(e.z) > 6.74 ? '#ffffff' : '#ffe14d'); O(land2, e.x, e.z, .5, null, .32 + Math.max(0, pathOf(sh.o).length - sh.n) / 60 * .8); } else { O(land, 0, 0, 0); O(land2, 0, 0, 0); }
  if (live && sw && !sw.serve && sw.m && coming) {
    left = sw.m.j - sh.n; const end = sw.t + left, f = end >= T.see + 2 ? fakeOf({ ...sw, t: end, seen: left < T.see && sw.log.length ? { btn: sw.log[Math.min(left, sw.log.length - 1)][0], x: sw.log[Math.min(left, sw.log.length - 1)][1], y: sw.log[Math.min(left, sw.log.length - 1)][2] } : { btn: sw.btn, x: mine.x, y: mine.y } }, mine.x, mine.y) : '';
    const pw = Math.min(1, end / T.charge) * (me.st < T.tiredAt ? .6 : 1) * (f && f !== 'slice' ? T.fakeP : 1), g = plan(me, sw.m.y, sw.m.z, sw.btn, mine.x, mine.y, pw, quality({ ...me, trip: Math.max(0, me.trip - left), sw: { ...sw, t: end } }, .44, f, sh)), c = riskOf(g) ? '#ff4a2e' : sw.btn === 'hard' ? '#ffb03a' : '#7fdcff';
    O(aimR, g.x, g.z, 1, c, 1.25 + Math.sin(clock * 14) * .1); O(aimDot, g.x, g.z, 1, c); const lag = sw.lag || T.see, can = left <= lag - 1 && sw.t + left > lag + 2; O(foot, X, Z, .95, can ? '#ffe14d' : '#ffffff', can ? 1.25 : 1); O(foot2, X, Z, .8, can ? '#ffe14d' : '#ffffff', .6 + Math.max(0, left) / 30 * .9);
  } else { for (const o of [aimR, aimDot, foot2]) O(o, 0, 0, 0); O(foot, X, Z, live && w.phase !== 'over' ? .35 : 0, '#ffffff'); }
  for (let i = 0; i < 2; i++) { const a = sc.arrows[i], p = w.p[i], v = p.sw; a.visible = live && !!v && !v.serve && !!v.m && v.t > 2; if (!a.visible) continue; const g = plan(p, v.m.y, v.m.z, v.seen.btn, v.seen.x, v.seen.y, .8, 1), px = mix(P.p[i].x, p.x, k), pz = mix(P.p[i].z, p.z, k), dx = g.x - px, dz = g.z - pz, L = Math.hypot(dx, dz) || 1; a.position.x = px + dx / L * .75; a.position.z = pz + dz / L * .75; a.rotation.y = Math.atan2(-dx, -dz); a.scale.set(1.25, 1, .55 + Math.min(1, Math.abs(g.z) / 6) * 1.0); a.material.color.set(v.seen.btn === 'hard' ? '#ff5a30' : '#35b6ff'); a.material.opacity = i ? .95 : .7; }
  if (live) { for (const [id, p] of [['#stMe', w.p[0]], ['#stFoe', w.p[1]]]) { const e = $(id); e.firstElementChild.style.transform = `scaleX(${p.st / 100})`; e.classList.toggle('low', p.st < T.feint); } }
  // แสงที่เท้า: คนที่เปิด Hawk Eye หรือ False Tempo อยู่ ทั้งสองฝ่ายเห็น
  for (let i = 0; i < 2; i++) { const p = w.p[i], c = p.tempo ? SKILLS.tempo.color : p.eye ? SKILLS.eye.color : ''; O(sc.glow[i], mix(P.p[i].x, p.x, k), mix(P.p[i].z, p.z, k), live && c ? .65 + Math.sin(clock * 9) * .25 : 0, c || null); }
  if (live) gauges(); sc.tick(dt); sc.draw();
  if (cut) { cut.t += real; $('#cut').hidden = false; if (cut.t >= cut.n) { cut = null; $('#cut').hidden = true; } else { const r = rigs[cut.i], h = r.root.localToWorld(face.copy(r.head)); sc.cutIn(r, { x: h.x, y: h.y, z: h.z, s: cut.i ? -1 : 1 }, cut.color, cut.t / cut.n); } }
}
const face = sc.cam.position.clone();
const { aimR, aimDot, foot, foot2, land, land2 } = sc;
let ema = 16, warm = 0;
function frame(t) {
  requestAnimationFrame(frame); const raw = Math.min(250, t - last); last = t; if (!w || document.hidden) return; const dt = Math.min(.05, raw / 1000);
  if (mode === 'stop') return; clock += dt; if (whyT > 0 && (whyT -= dt) <= 0) $('#why').hidden = true;
  if ((mode === 'play' || mode === 'practice') && raw < 240) { stat.frames++; stat.t += raw / 1000; if (raw > 25) stat.slowF++; }
  // เครื่องช้า: ลดความคมของภาพแทนการกระตุก
  ema += (raw - ema) * .04; if (++warm > 90 && ema > 21 && ratio > 1) { warm = 0; ratio = Math.max(1, ratio - .35); size(); }
  let k = 1; if (slow > 0) { slow -= dt; k = .35; } if (net) { net.pulse(); if (!net) return; if (mode !== 'menu') k = net.duel?.pace ?? 1; } acc += dt * k; let n = 0; while (acc >= DT && n++ < 5) { acc -= DT; if (!tick()) { acc = 0; prev = null; break; } if (still) still--; } if (n >= 5) acc = 0; draw(Math.min(1, acc / DT), dt * k);
}
function size() { const W = innerWidth, H = innerHeight; if (W && H) sc.fit(W, H, ratio); }

/* ---------- ปุ่มเมนู ---------- */
const snd = () => { for (const id of ['#snd', '#snd2']) $(id).textContent = 'Sound: ' + (sound ? 'on' : 'off'); $('#mute').setAttribute('aria-pressed', !sound); setSound(sound); }, chips = () => document.querySelectorAll('[data-to]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.to === to)));
document.addEventListener('pointerdown', wake, true); document.addEventListener('keydown', wake, true); document.addEventListener('click', e => { if (e.target.closest('.btn,.chip,.tool')) sfx.tap(); });
$('#goPractice').onclick = () => { drill = false; begin('practice'); }; $('#goDrill').onclick = () => { drill = true; begin('practice'); }; document.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { level = b.dataset.lv; save.set('lv', level); begin('play'); }); document.querySelectorAll('[data-to]').forEach(b => b.onclick = () => { to = +b.dataset.to; save.set('to', to); chips(); });
const mute = () => { sound = !sound; save.set('snd', sound ? '1' : '0'); snd(); }; $('#snd').onclick = $('#snd2').onclick = mute; $('#mute').onclick = e => { e.currentTarget.blur(); mute(); };
let was = 'play'; const halt = () => { if (net && mode === 'play') { net.menu = true; $('#stopT').textContent = 'The match keeps going'; $('#quit').textContent = 'Leave the match'; show('stop'); input.on = false; input.clear(); return; } if (mode !== 'play' && mode !== 'practice') return; $('#stopT').textContent = 'Paused'; $('#quit').textContent = 'Back to menu'; was = mode; mode = 'stop'; show('stop'); input.clear(); };
$('#pause').onclick = halt; $('#resume').onclick = () => { if (net) { net.menu = false; show(''); return; } mode = was; show(''); last = performance.now(); acc = 0; }; $('#quit').onclick = $('#home').onclick = () => begin('menu'); $('#again').onclick = () => net ? net.ready() : begin('play');
// เผลอปิดหน้าไปก็ยังก๊อปผล 5 แมตช์ล่าสุดได้จากเมนู เก็บไว้ในเครื่องนี้เท่านั้น
$('#lastR').hidden = !past.length; $('#lastR').onclick = async () => { const b = $('#lastR'); try { await navigator.clipboard.writeText(past.join('\n\n')); b.textContent = 'Copied'; } catch { b.textContent = 'Failed'; } setTimeout(() => { b.textContent = 'Results'; }, 1800); };
$('#copy').onclick = async () => { const m = $('#copyMsg'); try { await navigator.clipboard.writeText(stat.text); m.textContent = 'Copied. Paste it in the chat.'; } catch { m.textContent = stat.text; m.style.whiteSpace = 'pre-line'; } };
// เต็มจอ: ใช้ได้เฉพาะตอนผู้เล่นกดเอง และบางเครื่อง (iPhone) ไม่รองรับ
const full = () => document.fullscreenElement || document.webkitFullscreenElement, fullUi = () => { const f = !!full(); $('#full').setAttribute('aria-label', f ? 'Exit full screen' : 'Full screen'); $('#full').setAttribute('aria-pressed', f); $('#full2').textContent = f ? 'Exit full screen' : 'Full screen'; size(); };
async function goFull() {
  const e = document.documentElement; try { if (full()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document); else { const f = e.requestFullscreen || e.webkitRequestFullscreen; if (!f) throw 0; await f.call(e, { navigationUI: 'hide' }); if (matchMedia('(pointer:coarse)').matches) screen.orientation?.lock?.('landscape').catch(() => { }); } }
  catch { const n = $('#note'); n.hidden = false; clearTimeout(goFull.t); goFull.t = setTimeout(() => { n.hidden = true; }, 3500); }
}
$('#full').onclick = $('#full2').onclick = e => { e.currentTarget.blur(); goFull(); }; for (const k of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(k, fullUi);
addEventListener('keydown', e => { const plain = !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey; if (e.code === 'KeyF' && plain) goFull(); if (e.code === 'KeyM' && plain) mute(); if (e.code === 'Escape') mode === 'stop' || net?.menu ? $('#resume').click() : halt(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!net) halt(); sleep(); } else wake_(); }); const wake_ = () => { last = performance.now(); }; 
input.ground = sc.toGround; input.depth = (btn, y) => { const p = w.p[0], v = p.sw, m = v?.m; if (!m) return 3.5 - y * 3; return -plan(p, m.y, m.z, btn, 0, y, Math.min(1, (v.t + m.j - w.sh.n) / T.charge) * (p.st < T.tiredAt ? .6 : 1), 1).z; }; input.onpress = hudKeys; addEventListener('keydown', () => { if (input.on) hudKeys(); });
addEventListener('resize', size); ratio = Math.min(2, devicePixelRatio || 1); if (matchMedia('(hover:hover) and (pointer:fine)').matches) { input.used = 'keys'; $('#game').classList.add('pc'); }
// เล่นกับเพื่อน: ปุ่มขึ้นเฉพาะบนเว็บที่มีตัวส่งต่อ   เปิดจากลิงก์ห้องก็เข้าห้องเลย
const lobby = name => { begin('menu'); net = new Online({ name, to, kit: () => kit, skills: () => skills, show, begin: d => { net.menu = false; begin('play', d); }, mode: () => mode, quit: () => begin('menu') }); show('room'); };
$('#goFriend').onclick = () => lobby(''); $('#roomBack').onclick = () => begin('menu'); document.querySelectorAll('#roomTo [data-to]').forEach(b => b.addEventListener('click', () => net?.setTo(to)));
/* ---------- หน้าเลือกสกิล ---------- */
const tell = id => { const S = SKILLS[id], e = $('#kitInfo'); e.children[0].textContent = S.name; e.children[0].style.color = S.color; e.children[1].textContent = S.text; e.children[2].textContent = 'Beat it: ' + S.beat; };
const BOTKIT = 'You get one skill per rally. Fooling them charges it fastest. The bot carries ' + RIVAL.map(id => SKILLS[id].name).join(', ') + '.';
let from = 'menu'; const openKit = id => { from = id; $('#kitOn').hidden = !!net; $('#goDrill').hidden = !!net; $('#kitFoe').textContent = net ? 'You get one skill per rally. Fooling them charges it fastest.' + (net.rivalKit ? ` Your friend carries ${net.rivalKit}.` : '') : BOTKIT; show('kit'); };
const flip = () => { skills = !skills; save.set('sk', skills ? '1' : '0'); kitUi(); };
function kitUi() { net?.setKit(); for (const id of ['#goKit', '#kitOn', '#roomSk']) $(id).textContent = 'Skills: ' + (skills ? 'on' : 'off'); $('#kitOn').setAttribute('aria-pressed', skills); document.querySelectorAll('.card').forEach(b => b.setAttribute('aria-pressed', String(kit.includes(b.dataset.id)))); }
for (const [box, l] of [['#basic', BASIC], ['#ults', ULTS]]) for (const id of l) { const b = document.createElement('button'); b.className = 'card'; b.dataset.id = id; b.style.setProperty('--c', SKILLS[id].color); b.innerHTML = svg(id) + `<span>${SKILLS[id].name}</span>`; b.onclick = () => { tell(id); if (!kit.includes(id)) { kit = SKILLS[id].ult ? [kit[0], kit[1], id] : [kit[1], id, kit[2]]; save.set('kit', JSON.stringify(kit)); } sfx.tap(); kitUi(); }; $(box).append(b); }
$('#goKit').onclick = () => openKit('menu'); $('#roomKit').onclick = () => openKit('room'); $('#endKit').onclick = () => openKit('end'); $('#kitBack').onclick = () => { show(from); net?.paint(); }; $('#kitOn').onclick = $('#roomSk').onclick = flip; tell(kit[0]); kitUi();
size(); snd(); chips(); begin('menu'); Online.can().then(ok => { $('#goFriend').hidden = !ok; const n = Online.linked(); if (ok && n) lobby(n); }); requestAnimationFrame(t => { last = t; frame(t); }); document.documentElement.dataset.ok = 1;
if (new URLSearchParams(location.search).has('dev')) window.G = { fireEvents: events, get w() { return w; }, get net() { return net; }, get mode() { return mode; }, get stat() { return stat; }, size, set goal(v) { goal = v; got = 0; goalText(); }, get goal() { return goal; }, begin, sc, rigs, input, set level(v) { level = v; }, set to(v) { to = v; }, freeze(v) { if (v) { was = mode; mode = 'stop'; } else mode = was; }, tick, draw, draw2(dt) { const f = sc.draw; sc.draw = () => { }; draw(1, dt); sc.draw = f; } };

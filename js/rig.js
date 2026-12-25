// ขยับนักแบด: เลือกท่าจากกติกา (moves.js) ก้าวเท้าให้ปักพื้นจริง แล้วคำนวณข้อต่อส่งให้ร่าง (body.js)
// โมเดลหันหน้าไป -z   มุมและระยะของท่าใช้ z ไปข้างหน้า จึงกลับเครื่องหมายตอนคำนวณข้อต่อ
import * as T from '../vendor/three.module.min.js';
import { Body, loadBody, shared } from './body.js';
import { sample, SIZE, IDX as I, READY, GUARD } from './moves.js';
import { racketGeo, racketStrings, SPOT } from './racket.js';
export { shared, loadBody };
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const LIGHT = 'normalize(vec3(-.45,.85,.5))';
const VERT = `attribute vec3 color; varying vec3 vC,vN,vV; uniform vec2 uRes; uniform float uPx;
void main(){ vC=color; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
#ifdef LINE
 vec2 d=(projectionMatrix*viewMatrix*vec4(vN,0.)).xy; gl_Position.xy+=normalize(d+1e-5)*uPx/uRes*2.*gl_Position.w
 #ifdef THIN
 *.36
 #endif
 ;
#endif
}`;
const FRAG = `precision highp float; varying vec3 vC,vN,vV; uniform vec3 uGlow;
void main(){
#ifdef LINE
 gl_FragColor=vec4(vC*vec3(.16,.13,.24)+vec3(.03,.02,.06),1.);
#else
 vec3 N=normalize(vN),W=normalize(vV); float d=dot(N,${LIGHT}); float s=smoothstep(.02,.08,d); float r=smoothstep(.62,.72,1.-max(dot(N,W),0.))*step(0.,N.y+.2);
 vec3 c=mix(vC*vec3(.60,.55,.80),vC,s); c+=r*.20*vec3(1.,.93,.8)+uGlow;
 #ifdef SHINE
 c+=smoothstep(.93,.96,dot(N,normalize(W+${LIGHT})))*.55;
 #endif
 gl_FragColor=vec4(c,1.);
#endif
 #include <colorspace_fragment>
}`;
const mats = (glow, shine) => [new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...shared, uGlow: glow }, defines: shine ? { SHINE: 1 } : {} }), new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...shared, uGlow: glow }, defines: shine ? { LINE: 1, THIN: 1 } : { LINE: 1 }, side: T.BackSide })];

// รวมหลายรูปทรงเป็นชิ้นเดียว ลดจำนวนครั้งที่ต้องวาด
export class Mold {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, at = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0]) {
    const g = geo.index ? geo.toNonIndexed() : geo, m = new T.Matrix4().compose(V(...at), new T.Quaternion().setFromEuler(new T.Euler(...rot)), V(...scale)), nm = new T.Matrix3().getNormalMatrix(m), c = new T.Color(color), v = V(), P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(c.r, c.g, c.b); } return this;
  }
  done() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); return g; }
}
const lathe = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 14);
const limb = (r1, r2, l) => lathe([[.001, -r1 * .8], [r1 * .8, -r1 * .5], [r1, 0], [(r1 + r2) / 2, l * .5], [r2, l], [r2 * .8, l + r2 * .5], [.001, l + r2 * .8]]);

export const LOOKS = {
  me: { cut: 'hairA', skin: '#fff6ee', hair: '#4a66c8', shirt: '#ffffff', trim: '#1f6fe0', shorts: '#1f4fb0', sock: '#ffffff', shoe: '#ffffff', sole: '#ff5a3c', band: '#ff5a3c', eye: '#3f8cff', frame: '#1f6fe0', frame2: '#35c3ff', grip: '#f3f4fb', grip2: '#a9b2d6', ink: '#1f6fe0' },
  rival: { cut: 'hairB', skin: '#fdeee4', hair: '#e6dcf6', shirt: '#2f2740', trim: '#ee2f52', shorts: '#e02f4f', sock: '#2f2740', shoe: '#f6f2ff', sole: '#ee2f52', band: '#ee2f52', eye: '#ff3f5f', frame: '#e02f4f', frame2: '#ff8a3c', grip: '#3b3352', grip2: '#1b1728', ink: '#ee2f52' },
};
let blob; export const softDot = () => { if (blob) return blob; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return blob = new T.CanvasTexture(c); };


const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = u => u * u * (3 - 2 * u);
const Q = () => new T.Quaternion(), eu = new T.Euler(), m4 = new T.Matrix4(), t1 = V(), t2 = V(), t3 = V(), t4 = V(), qa = Q(), qb = Q();
// มุมแบบท่า -> การหมุนของโมเดล
const turn = (q, yaw, pitch, roll) => q.setFromEuler(eu.set(-pitch, -yaw, -roll, 'YXZ'));
const basis = (q, x, y) => { t3.copy(x).normalize(); t4.copy(y).addScaledVector(t3, -t3.dot(y)).normalize(); return q.setFromRotationMatrix(m4.makeBasis(t3, t4, V().crossVectors(t3, t4))); };
const aim2 = (q, inv, x, y) => basis(q, x, y).multiply(inv); // หมุนจากท่าพักไปทิศ x โดยให้ข้างหนึ่งหันไปทาง y
const FAST = { smash: 1, drive: 1, whip: 1, clear: 1, lift: 1, serveL: 1 };
const G = 9.81, STEP = { ankle: .121 };

export class Fighter {
  constructor(scene, look, scale = 1) {
    this.scale = scale; this.body = new Body(look); this.root = this.body.group; this.root.scale.setScalar(scale); scene.add(this.root); const B = this.body, id = B.id; this.id = id;
    const [m, line] = mats({ value: new T.Color(0, 0, 0) }, 1), geo = racketGeo(look), r = this.rk = new T.Group(); for (const x of [line, m]) { const o = new T.Mesh(geo, x); o.frustumCulled = false; r.add(o); } this.root.add(r);
    r.add(racketStrings(look));
    const glow = z => { const o = new T.Sprite(new T.SpriteMaterial({ map: softDot(), blending: z ? T.NormalBlending : T.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, opacity: 0 })); if (z) o.renderOrder = -1; scene.add(o); return o; }; this.fire = glow(0); this.fire2 = glow(1);
    this.shade = new T.Mesh(new T.CircleGeometry(.40, 20), new T.MeshBasicMaterial({ color: '#0d1a33', transparent: true, opacity: .34, depthWrite: false })); this.shade.rotation.x = -Math.PI / 2; this.shade.position.y = .012; scene.add(this.shade);
    // รอยไม้: แถบโค้งตามหัวไม้ตอนสะบัด
    this.N = 40; this.trail = []; const tg = this.tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(new Float32Array(this.N * 6), 3)); tg.setAttribute('color', new T.BufferAttribute(new Float32Array(this.N * 8), 4)); const ix = []; for (let i = 0; i < this.N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); tg.setIndex(ix); this.arc = new T.Mesh(tg, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false })); this.arc.frustumCulled = false; scene.add(this.arc);
    const R = n => B.rest[id[n]], D = (a, b) => V().subVectors(R(b), R(a)), inv = (x, y) => basis(Q(), x, y).invert(); this.len = { ua: D('R_UpperArm', 'R_LowerArm').length(), fa: D('R_LowerArm', 'R_Hand').length(), th: D('R_UpperLeg', 'R_LowerLeg').length(), sh: D('R_LowerLeg', 'R_Foot').length() }; this.inv = {};
    for (const s of ['L', 'R']) { this.inv[s] = { ua: inv(D(s + '_UpperArm', s + '_LowerArm'), V(0, 0, -1)), fa: inv(D(s + '_LowerArm', s + '_Hand'), V(0, 0, -1)), th: inv(D(s + '_UpperLeg', s + '_LowerLeg'), V(0, 0, -1)), sh: inv(D(s + '_LowerLeg', s + '_Foot'), V(0, 0, -1)) }; }
    this.invGrip = inv(V(.42, 0, -.9), V(1, 0, .3)); // ไม้พาดฝ่ามือเฉียงไปทางนิ้วโป้ง
    this.v = Float32Array.from(READY); this.g = new Float32Array(SIZE); this.off = new Float32Array(SIZE); this.vel = new Float32Array(SIZE); this.old = Float32Array.from(READY); this.name = ''; this.half = .08; this.hit = null; this.mood = ''; this.air = 0; this.heat = 0; this.tone = new T.Color(); this.lean = [0, 0]; this.lv = [0, 0]; this.pv = [0, 0]; this.look = [0, 0]; this.tip = V(); this.wind = [0, 0, 0, 0]; this.hop = 9; this.tripT = 9; this.wy = 0; this.moodT = 0; this.gait = false; this.guard = 0; this.sx = this.sz = 0; this.near = 1; this.pace = 0; this.drop = 0; this.ph = null; this.face = this.fv = this.fw = this.bob = this.back = 0;
    this.ft = [0, 1].map(i => ({ s: i ? 'L' : 'R', x: 0, z: 0, y: 0, yaw: 0, t: 1, dur: .16, fx: 0, fz: 0, fy: 0, air: false, set: false }));
  }
  swing(ev) { const full = FAST[ev.kind]; this.hit = { t: 0, x: ev.x, y: ev.h, z: ev.z, ax: ev.ax || 0, clip: ev.kind.startsWith('serve') ? ev.kind : (full ? (ev.kind === 'clear' ? 'hardHi' : 'hard') : 'soft').replace(/^(hard|soft)$/, '$1' + (ev.h > 1.55 ? 'Hi' : 'Lo')), full, H: this.H || 0 }; if (ev.kind === 'lift') this.hit.clip = 'hardLo'; this.hit.side = ev.side || 0; if (ev.side === 1) this.hit.clip += 'B'; }
  split() { if (this.hop > .45) this.hop = 0; } // กระโดดแยกขาเตรียมตัว ตอนคู่แข่งกำลังจะตี
  update(s, side, dt, time) {
    const g = this.g, sw = s.sw, spd = Math.hypot(s.vx, s.vz), lx = s.vx * side, lz = -s.vz * side; dt = Math.max(dt, 1e-4);
    if (Math.hypot(s.x - this.sx, s.z - this.sz) > .3) { for (const f of this.ft) f.set = false; this.hit = null; this.gait = false; this.pace = this.air = 0; this.lean = [0, 0]; this.lv = [0, 0]; } this.sx = s.x; this.sz = s.z; // ถูกย้ายที่ตอนขึ้นแต้มใหม่: วางเท้าใหม่ ไม่ลากขาตาม
    /* ---- เลือกท่ากับเวลาในท่า ---- */
    let name = 'ready', tau = 0, B = null, w = 0; this.tripT = s.trip > 0 ? Math.min(this.tripT > 1 ? 0 : this.tripT + dt, .6) : this.tripT < .6 ? this.tripT + dt : 9;
    if (this.mood) { name = this.mood; this.moodT += dt; } else { this.moodT = 0; if (this.hit) { name = this.hit.clip; tau = this.hit.t; B = this.hit; w = 1 - ease(cl(tau / .06, 0, 1)); } else if (this.tripT < .6 && !(sw && s.trip <= 0)) { name = 'trip'; tau = this.tripT; } else if (sw?.serve) { name = 'serveS'; tau = -Math.max(0, 15 - sw.t) / 60; } else if (s.serving) { name = 'serveS'; tau = -9; } else if (sw?.m) { B = sw.m; name = sw.seen.btn + (B.y > 1.55 ? 'Hi' : 'Lo') + (sw.side === 1 ? 'B' : ''); tau = -s.left / 60; w = ease(cl(1 + tau / .055, 0, 1)); } }
    const side_ = this.hit ? this.hit.side : sw?.side || 0, high = name.includes('Hi'), back = name.endsWith('B'); if (name === 'ready') { g.set(READY); const to = s.guard ? 1 : 0; this.guard += (to - this.guard) * (1 - Math.exp(-11 * dt)); if (this.guard > .01) for (let i = 0; i < SIZE; i++) g[i] += (GUARD[i] - READY[i]) * this.guard; } else { this.guard = 0; sample(name, tau, g); }
    if (side_ === 2 && high) { const k = ease(cl(1 + (tau + .06) / .22, 0, 1)) * ease(cl(1 - tau / .3, 0, 1)); g[I.c + 2] -= .34 * k; g[I.hr + 2] -= .12 * k; g[I.h] -= .06 * k; g[I.f + 2] -= .10 * k; g[I.f + 3] -= .06 * k; } // อ้อมหัว: เอนซ้ายทั้งตัว ลงน้ำหนักเท้าซ้าย
    /* ---- กระโดดตามแรงโน้มถ่วงจริง: ขึ้นสูงสุดพอดีตอนโดนลูก ---- */
    let H = 0; if (B && high) { if (!this.hit) this.H = cl(B.y - (name === 'hardHi' ? 2.38 : back ? 2.40 : 2.46), 0, back ? .22 : .52); H = this.H; } let jump = Math.max(0, H - G / 2 * (tau + .03) ** 2); if (!H) jump = 0;
    const up = Math.sqrt(2 * H / G); if (H > .03 && tau < 0) g[I.h + 1] -= .16 * Math.exp(-(((tau + up + .06) / .07) ** 2)); if (H > .03 && this.hit) g[I.h + 1] -= .12 * Math.exp(-(((tau - up - .07) / .07) ** 2)); // ย่อก่อนโดด ย่อรับตอนลง
    if (this.mood === 'win') { const c = (this.moodT * 1.5) % 1, T_ = .42; jump = c < T_ ? 1.35 * c / 1.5 * (T_ - c) / 1.5 * 9.81 / 2 * .9 : 0; g[I.h + 1] -= .13 * Math.exp(-(((c - T_ - .08) / .08) ** 2)); g[I.r + 1] += .05 * Math.sin(c * 6.28); }
    if (this.mood === 'lose') { g[I.c + 1] += .04 * Math.sin(this.moodT * 5); g[I.h + 1] += .012 * Math.sin(this.moodT * 5); }
    this.hop += dt; if (this.hop < .26 && !sw && !this.hit && !this.mood && this.tripT > 1 && !(spd > 2.2)) { const c = this.hop; jump = Math.max(jump, G / 2 * c * (.125 - c) * 1.5); if (c > .10) g[I.h + 1] -= .09 * Math.sin(Math.PI * Math.min(1, (c - .10) / .16)); g[I.f] += .20; g[I.f + 2] -= .20; }
    this.air = Math.max(0, Math.min(jump, this.air + 3.4 * dt)); if (jump <= 0 && this.air > 0) this.air = Math.max(0, this.air - 3.2 * dt);
    /* ---- เล็งไปทางไหน บอกด้วยทั้งตัว ---- */
    if (sw?.m && !sw.serve && !this.mood && !this.hit) { const x = sw.seen.x, y = sw.seen.y, k = cl(-tau * 9, .25, 1), hi = high; g[I.h] += x * .06 * k; g[I.hr + 2] += x * .10 * k; g[I.c + 2] += x * .24 * k; g[I.c] += (hi ? -.26 : -.34) * x * k; g[I.hr] -= x * .16 * k; g[I.l] += x * .16 * k; if (sw.seen.btn === 'soft' && y < -.25) { g[I.c + 1] -= .20 * k; g[I.h + 1] -= .05 * k; g[I.r + 1] -= .09 * k; g[I.d + 2] -= .55 * k; } }
    if (this.hit && this.hit.t > .03) g[I.c] -= this.hit.ax * .22 * cl(1 - this.hit.t / .4, 0, 1);
    /* ---- วิ่ง: สะโพกหันไปทางที่วิ่ง อกหันตามครึ่งเดียวเพราะตายังมองลูก ---- */
    if (!this.gait && spd > 1.5 && !this.mood) { this.gait = true; this.ph = null; this.back = 0; } else if (this.gait && (spd < 1.0 || this.mood)) this.gait = false;
    const nr = this.hit ? ease(cl((this.hit.t - .13) / .12, 0, 1)) : name === 'ready' ? 1 : name === 'trip' || s.serving ? 0 : ease(cl((-tau - (back && high ? .26 : .16)) / .16, 0, 1)), near = this.near += cl(nr - this.near, -dt / .10, dt / .10), u = this.pace += (cl((spd - .8) / 1.8, 0, 1) - this.pace) * (1 - Math.exp(-13 * dt)), way = Math.atan2(lx, lz); // near = ยังไม่ถึงจังหวะตี
    { let to = way; const chase = s.coming || sw; if (!chase && Math.abs(way) > 2.0) to = way - Math.sign(way) * Math.PI; else if (Math.abs(way) > 2.1) { this.back ||= way < 0 && way > -2.7 ? -1 : 1; to = 2.1 * this.back; } else this.back = 0; if (!chase) to = cl(to, -1.0, 1.0); to *= u; this.fv += ((to - this.face) * 330 - this.fv * 34) * Math.min(dt, .03); this.face += this.fv * Math.min(dt, .03); }
    const legs = this.gait ? u : 0, fw = this.fw; // fw = เท้าขวานำ(+) หรือเท้าซ้ายนำ(-) ตามแนวสะโพก
    if (near) { const n = near * u; g[I.hr] += (this.face + .04 - g[I.hr]) * n; g[I.c] += (this.face * .52 + .10 - g[I.c]) * (name === 'ready' ? u : 0); const f = cl(lz / 3.5, 0, 1); g[I.hr + 1] += f * .06 * n; g[I.c + 1] += (f * .12 - cl(-lz / 3.5, 0, 1) * .14) * near; g[I.hr] -= fw * .17 * legs * near; g[I.c] += fw * .09 * legs * near; g[I.l + 2] += fw * .15 * legs * near; g[I.l + 1] += fw * .05 * legs * near; g[I.r + 2] -= fw * .07 * legs * near; }
    g[I.c] = g[I.hr] + cl(g[I.c] - g[I.hr], -1.15, 1.15); g[I.h + 1] += legs * near * .035 + legs * .024 * this.bob;
    if (name === 'ready') { const c = Math.sin(time * 7.2 + side); g[I.h + 1] += c * .014 * (1 - u); g[I.h] += Math.sin(time * 3.1 + side) * .022 * (1 - u); g[I.r + 1] += Math.sin(time * 7.2 + side - .9) * .012; g[I.d] += Math.sin(time * 3.1 + side) * .10; }
    /* เอนตามแรงเร่งจริง แปลงเข้ากรอบของสะโพกกับอกที่หันอยู่ */
    const ax = (lx - this.pv[0]) / dt, az = (lz - this.pv[1]) / dt; this.pv = [lx, lz]; for (const [i, a] of [[0, ax], [1, az]]) { const to = cl(a / G * .30, -.42, .42); this.lv[i] += ((to - this.lean[i]) * 190 - this.lv[i] * 24) * dt; this.lean[i] += this.lv[i] * dt; }
    for (const [o, kr, kp] of [[I.hr, .55, .45], [I.c, 1, .8]]) { const a = g[o], sn = Math.sin(a), cs = Math.cos(a); g[o + 2] += (this.lean[0] * cs - this.lean[1] * sn) * kr; g[o + 1] += (this.lean[0] * sn + this.lean[1] * cs) * kp; }
    /* ---- เปลี่ยนท่า: เก็บความเร็วเดิมไว้แล้วค่อยสลายส่วนต่าง ไม่ดึงเป็นเส้นตรง ---- */
    const key = name; if (key !== this.name) { this.half = name === 'ready' ? .10 : this.hit ? .035 : name === 'trip' ? .05 : sw && !sw.serve ? cl(s.left / 60 * .28, .030, .085) : .09; for (let i = 0; i < SIZE; i++) { this.off[i] = this.v[i] - g[i]; this.vel[i] = cl((this.v[i] - this.old[i]) / (this.odt || dt), -9, 9) * .6; } this.name = key; }
    const y = 1.678 / this.half, ex = Math.exp(-y * dt); this.old.set(this.v); this.odt = dt; for (let i = 0; i < SIZE; i++) { const j1 = this.vel[i] + this.off[i] * y; this.off[i] = ex * (this.off[i] + j1 * dt); this.vel[i] = ex * (this.vel[i] - j1 * y * dt); this.v[i] = g[i] + this.off[i]; }
    if (!(this.hit && this.hit.t < .2)) { const m = (name !== 'ready' && tau > -.2 ? 21 : 13) * dt; for (const i of [I.hr, I.c]) this.v[i] = this.old[i] + cl(this.v[i] - this.old[i], -m, m); } // นอกจังหวะสะบัด ตัวหันได้ไม่เกินที่คนทำได้
    /* ---- มองลูก ---- */
    { let yaw = 0, pit = .05; if (this.mood === 'lose') pit = .75; else if (this.mood === 'win') pit = -.15; else if (s.ball) { const bx = (s.ball.x - s.x) * side, bz = -(s.ball.z - s.z) * side, d = Math.hypot(bx, bz); yaw = bz < .1 && d < .9 ? this.look[0] : Math.atan2(bx, bz); pit = -Math.atan2(s.ball.y - 1.6, Math.max(.5, d)); } const c = this.v[I.c]; yaw = c + cl(wrap(yaw - c), -1.25, 1.25); const k = 1 - Math.exp(-13 * dt); this.look[0] += (yaw - this.look[0]) * k; this.look[1] += (cl(pit, -.8, .75) - this.look[1]) * k; }
    this.feet(s, side, dt, spd, lx, lz, near);
    this.root.position.set(s.x, 0, s.z); this.root.rotation.y = side > 0 ? 0 : Math.PI; this.root.updateMatrixWorld();
    this.solve(s, side, dt, B, w); this.shade.position.x = s.x; this.shade.position.z = s.z; this.shade.scale.setScalar(1 - this.air * .5); if (this.hit && (this.hit.t += dt) > .46) this.hit = null;
    this.paint(s, dt, time, name, tau);
  }
  /* ---- เท้า: ปักอยู่กับพื้นจนกว่าจะต้องก้าว แล้วก้าวไปดักหน้าตัว
     วิ่ง = ขาสลับเป็นรอบ ลงบนแนวแคบตามทิศวิ่ง มีช่วงลอยสั้นๆ   ยืน/ตี = ก้าวไปหาตำแหน่งยืนของท่านั้น ---- */
  feet(s, side, dt, spd, lx, lz, near) {
    const v = this.v, F = this.ft, hy = v[I.hr], run = cl(spd / 3.7, 0, 1), fly = this.air > .015, goal = [];
    for (let i = 0; i < 2; i++) { const f = F[i], o = I.f + i * 2; goal[i] = [v[o], v[o + 1]]; if (!f.set || Math.hypot(f.x - s.x, f.z - s.z) > 1.6) { f.set = true; f.x = s.x + v[o] * side; f.z = s.z - v[o + 1] * side; f.t = 1; f.y = f.p = 0; f.yaw = hy; } }
    const gait = this.gait && !fly && near > .3, dx = spd ? lx / spd : 0, dz = spd ? lz / spd : 1, off = Math.atan2(lx, lz) - hy, along = f => ((f.x - s.x) * dx - (f.z - s.z) * dz) * side;
    const lift = (f, dur, g) => { f.t = 0; f.tx = null; f.dur = dur; f.fx = f.x; f.fz = f.z; f.fy = (f.h || 0) * .9; f.fp = Math.asin(cl((f.h || 0) / .15, 0, .95)); f.g = g; };
    const back = Math.cos(off) < -.3, rate = 2.75 + .43 * spd + (back ? .9 : 0), cyc = 2 / rate, duty = .60 - .18 * run, half = spd * cyc * duty / 2; // รอบก้าว สัดส่วนเวลาที่เท้าติดพื้น ครึ่งระยะที่ตัวผ่านเท้า
    const err = i => { const f = F[i], gx = s.x + goal[i][0] * side, gz = s.z - goal[i][1] * side; return Math.hypot(gx - f.x, gz - f.z); };
    for (const f of F) if (!fly && f.air) { f.air = false; f.t = 1; f.y = 0; }
    if (gait) { // เท้าที่อยู่ท้ายสุดออกก่อน จากนั้นสลับกันครึ่งรอบ
      if (this.ph === null) { const a = F[0].t < 1 ? 1 : F[1].t < 1 ? 0 : along(F[0]) < along(F[1]) ? 0 : 1; this.ph = (duty - a * .5 - .001 + 1) % 1; }
      const p0 = this.ph; this.ph += dt / cyc; for (let i = 0; i < 2; i++) { const a = p0 + i * .5, b = this.ph + i * .5, f = F[i]; if (f.t >= 1 && (Math.floor(a - duty) < Math.floor(b - duty) || (F[1 - i].t >= 1 && along(f) < -.62))) lift(f, (1 - duty) * cyc, true); }
    } else { this.ph = null; const dur = .18 - .035 * run; if (!fly) for (const i of err(0) > err(1) ? [0, 1] : [1, 0]) { const f = F[i], o = F[1 - i]; if (f.t >= 1 && (o.t >= 1 || (o.t > .72 && spd > 2)) && err(i) > .11 + .12 * run) lift(f, cl(.10 + err(i) * .14, dur, .25), false); } }
    for (let i = 0; i < 2; i++) {
      const f = F[i], sg = i ? -1 : 1, out = i ? -.26 : .30, yaw = gait ? hy + sg * .06 + (back ? 0 : cl(wrap(off), -.55, .55)) : hy * .9 + out; f.p ||= 0;
      if (fly) { f.air = true; const k = 1 - Math.exp(-18 * dt); f.x += (s.x + goal[i][0] * side * .8 - f.x) * k; f.z += (s.z - goal[i][1] * side * .8 - f.z) * k; f.y = this.air * (i ? .92 : 1) + (i ? .02 : .05) * Math.min(1, this.air * 8); f.yaw += wrap(yaw - f.yaw) * k; f.t = 1; f.g = false; f.p *= 1 - k; continue; }
      if (f.t < 1) {
        f.t = Math.min(1, f.t + dt / f.dur); const t = f.t, u = ease(t), rest = (1 - t) * f.dur; let tx, tz;
        if (f.g && gait) { let px = Math.cos(hy) * sg * .085, pz = -Math.sin(hy) * sg * .085; const a = px * dx + pz * dz, c = px * dz - pz * dx, w = Math.sign(c || sg) * Math.max(Math.abs(c), .06); px = dx * a * .6 + dz * w; pz = dz * a * .6 - dx * w; tx = s.x + (px + dx * half * .92) * side + s.vx * rest; tz = s.z - (pz + dz * half * .92) * side + s.vz * rest; }
        else { const l = rest + f.dur * .62 * (near > .3 ? .5 : 1); tx = s.x + goal[i][0] * side + s.vx * l; tz = s.z - goal[i][1] * side + s.vz * l; }
        { const ox = tx - s.x, oz = tz - s.z, l = Math.hypot(ox, oz), mx = this.hit || near < .3 ? .95 : .62 + spd * rest; if (l > mx) { tx = s.x + ox * mx / l; tz = s.z + oz * mx / l; } } // ไม่ก้าวไกลกว่าที่ขาถึง
        if (f.tx === null) { f.tx = tx; f.tz = tz; } else { const c = 1 - Math.exp(-13 * dt); f.tx += (tx - f.tx) * c; f.tz += (tz - f.tz) * c; } f.x = f.fx + (f.tx - f.fx) * u; f.z = f.fz + (f.tz - f.fz) * u; const kick = f.g ? Math.sin(Math.PI * Math.pow(t, .78)) * (.07 + (back ? .06 : .17) * run) : Math.sin(Math.PI * t) * (.045 + .06 * run); f.y = kick + f.fy * (1 - u); f.p = f.g ? f.fp * (1 - u) + (back ? .25 : .75 * run) * Math.sin(Math.PI * Math.pow(t, .7)) * (1 - t) - (back ? -.12 : .22) * u : f.fp * (1 - u); f.yaw += wrap(yaw - f.yaw) * (1 - Math.exp(-16 * dt)); if (t >= 1) f.y = 0;
      } else { f.p *= Math.exp(-22 * dt); if (!gait && Math.abs(wrap(yaw - f.yaw)) > .5) f.yaw += wrap(yaw - f.yaw) * (1 - Math.exp(-9 * dt)); } // บิดปลายเท้าตามสะโพก
    }
    // บอกท่อนบนว่าเท้าไหนนำ และตัวลอยหรือยุบ
    const hx = Math.sin(hy), hz = Math.cos(hy), d = f => ((f.x - s.x) * hx - (f.z - s.z) * hz) * side, k = 1 - Math.exp(-20 * dt); this.fw += (cl((d(F[0]) - d(F[1])) / .75, -1, 1) - this.fw) * k; this.bob += ((gait ? (F[0].t < 1 && F[1].t < 1 ? 1 : -.5) : 0) - this.bob) * k;
  }
  limb2(q1, q2, from, to, l1, l2, pole, iv1, iv2) { // สองท่อน: คืนตำแหน่งข้อพับ
    t1.subVectors(to, from); let L = t1.length(); const mx = (l1 + l2) * .998; if (L > mx) { to.copy(from).addScaledVector(t1, mx / L); L = mx; } if (L < .12) L = .12; t1.normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); t2.copy(pole).addScaledVector(t1, -pole.dot(t1)).normalize(); const j = V().copy(from).addScaledVector(t1, x).addScaledVector(t2, h), n = V().copy(t2); this.n = n;
    aim2(q1, iv1, V().subVectors(j, from), n); aim2(q2, iv2, V().subVectors(to, j), n); return j;
  }
  solve(s, side, dt, ball, w) {
    const v = this.v, B = this.body, id = this.id, q = B.q, p = B.p, R = B.rest, L = this.len, set = (n, qq) => B.place(id[n], qq);
    const qH = turn(Q(), v[I.hr], v[I.hr + 1], v[I.hr + 2]), qC = turn(Q(), v[I.c], v[I.c + 1], v[I.c + 2]), hip = V(v[I.h], v[I.h + 1] + this.air, -v[I.h + 2]);
    // ลูกอยู่ไกลกว่าที่แขนถึง: เอื้อมด้วยทั้งตัว
    let b = null; if (ball && w > 0) { b = V((ball.x - s.x) * side / this.scale, ball.y / this.scale, (ball.z - s.z) * side / this.scale); hip.x += cl(b.x - (this.name.endsWith('B') ? -.32 : .32), -.35, .35) * .55 * w; hip.z += cl(b.z + .30, -.35, .35) * .45 * w; if (!this.air) hip.y += cl(b.y - (this.name.includes('Hi') ? 2.36 : 1.02), -.26, .04) * .75 * w; }
    // เท้า -> ข้อเท้า แล้วลดสะโพกจนขาทั้งสองถึงพื้น
    const F = this.ft.map(f => ({ s: f.s, x: (f.x - s.x) * side / this.scale, z: (f.z - s.z) * side / this.scale, y: f.y / this.scale, yaw: f.yaw, p: f.p || 0, f, heel: f.t < 1 ? f.g ? 0 : Math.sin(Math.PI * Math.min(1, f.t * 1.15)) * .07 * cl(Math.hypot(s.vx, s.vz) / 2, .3, 1.2) : 0 })), full = (L.th + L.sh) * .985; let drop = 0;
    for (const f of F) { const jx = V().subVectors(R[id[f.s + '_UpperLeg']], R[0]).applyQuaternion(qH), hx = hip.x + jx.x, hz = hip.z + jx.z, d = Math.hypot(f.x - hx, f.z - hz), ank = f.y + STEP.ankle + f.heel, dr = Math.sqrt(Math.max(.02, full * full - d * d)); let over = hip.y + jx.y - (ank + dr); if (over > 0) { const h = Math.min(over, .085); f.heel += h; over -= h; if (over > 0 && !f.y) drop = Math.max(drop, over); } f.f.h = f.heel; } this.drop += (Math.min(drop, .20) - this.drop) * (1 - Math.exp(-(drop > this.drop ? 26 : 14) * dt)); hip.y -= this.drop;
    B.p[0].copy(hip); q[0].copy(qH); const qs = Q(); set('C_Spine', qs.slerpQuaternions(qH, qC, .3)); set('C_Chest', qs.slerpQuaternions(qH, qC, .68)); set('C_UpperChest', qC); const qHd = turn(Q(), this.look[0], this.look[1] + .06, v[I.c + 2] * .35); set('C_Neck', qs.slerpQuaternions(qC, qHd, .45)); set('C_Head', qHd);
    /* แขน */
    const arm = (S, sg, io, ie) => {
      const hand = V(v[io], v[io + 1], -v[io + 2]), lift = cl(hand.y / .46, -.2, 1) * .42 + .02, fwd = cl(v[io + 2] / .46, -.6, 1) * .22; set(S + '_Shoulder', qs.setFromEuler(eu.set(0, sg * fwd, sg * lift, 'YXZ')).premultiply(qC)); const from = set(S + '_UpperArm', qC).clone(); return { from, to: hand.applyQuaternion(qC).add(from), pole: V(v[ie], v[ie + 1], -v[ie + 2]).applyQuaternion(qC) };
    };
    const a = arm('R', 1, I.r, I.e), D = V(v[I.d], v[I.d + 1], -v[I.d + 2]).normalize().applyQuaternion(qC), mx = (L.ua + L.fa) * .99;
    if (b) { const h = V().copy(b).addScaledVector(D, -.54).sub(a.from); if (h.length() > mx) h.setLength(mx); h.add(a.from); a.to.lerp(h, w); t1.subVectors(b, a.to).normalize(); D.lerp(t1, w).normalize(); }
    const qu = Q(), qf = Q(), j = this.elbow(qu, qf, a, L, this.inv.R); set('R_UpperArm', qu); set('R_LowerArm', qf); const f = V().subVectors(a.to, j).normalize(), th = V(0, 0, -1).applyQuaternion(qf), qh = aim2(Q(), this.invGrip, D, V().copy(f).addScaledVector(th, -.3)); set('R_Hand', qh);
    const rk = this.rk; rk.position.set(.075, -.022, 0).applyQuaternion(qh).add(p[id.R_Hand]); if (b && w > .5) D.lerp(t1.subVectors(b, rk.position).normalize(), (w - .5) * 2).normalize(); t1.set(0, .1, -1).applyQuaternion(qs.slerpQuaternions(qH, qC, .5)); t2.copy(t1).addScaledVector(D, -t1.dot(D)); if (t2.lengthSq() < .01) t2.set(0, 1, 0).applyQuaternion(qC); t2.normalize(); rk.quaternion.setFromRotationMatrix(m4.makeBasis(V().crossVectors(D, t2), D, t2)); this.D = D;
    const l = arm('L', -1, I.l, I.k); if (s.hold && !this.hit) { const h = V((s.hold.x - s.x) * side / this.scale, s.hold.y / this.scale + .02, (s.hold.z - s.z) * side / this.scale + .07); l.to.lerp(h, 1); } this.elbow(qu, qf, l, L, this.inv.L); set('L_UpperArm', qu); set('L_LowerArm', qf); set('L_Hand', qs.copy(qf));
    /* ขา */
    for (const f of F) {
      const S = f.s, from = B.place(id[S + '_UpperLeg'], qH).clone(), hl = cl(f.heel, 0, .15), yaw = f.yaw, dx = Math.sin(yaw), dz = -Math.cos(yaw), tip = Math.asin(cl(hl / .15, 0, .95)), to = V(f.x + dx * hl * .35, f.y + STEP.ankle + hl, f.z + dz * hl * .35), pole = V(dx, .12, dz).lerp(V(0, .1, -1).applyQuaternion(qH), .35);
      this.limb2(qu, qf, from, to, L.th, L.sh, pole, this.inv[S].th, this.inv[S].sh); B.place(id[S + '_UpperLeg'], qu); B.place(id[S + '_LowerLeg'], qf); const air = f.f.g ? f.p : f.p + (f.y > .05 ? .35 * cl(f.y * 6, 0, 1) : 0); B.place(id[S + '_Foot'], turn(qs, yaw, tip + air, 0)); B.place(id[S + '_ToeBase'], turn(qs, yaw, tip * .25 + air, 0));
    }
    /* ผม: สปริงตามแรงเหวี่ยงของหัว */
    const hd = this.head = p[id.C_Head], W = this.wind, hv = this.hp ? [(hd.x + s.x * side - this.hp[0]) / dt, (hd.z + s.z * side - this.hp[1]) / dt, (hd.y - this.hp[2]) / dt] : [0, 0, 0]; this.hp = [hd.x + s.x * side, hd.z + s.z * side, hd.y];
    for (const [i, a] of [[0, cl(-hv[0] * .10, -.5, .5)], [1, cl(-hv[1] * .10 - Math.max(0, -hv[2]) * .06, -.5, .5)]]) { W[i + 2] += ((a - W[i]) * 210 - W[i + 2] * 13) * Math.min(dt, .03); W[i] = cl(W[i] + W[i + 2] * Math.min(dt, .03), -.7, .7); }
    for (const i of B.kids) { const deep = B.bones[B.bones[i].p].n.startsWith('hair') ? 1.2 : .45; B.place(i, qs.setFromEuler(eu.set(-W[1] * deep * .8, 0, W[0] * deep * .8)).multiply(q[id.C_Head])); }
    B.flush();
  }
  elbow(qu, qf, a, L, iv) { // แขนพับไปทางตรงข้ามกับศอก
    t1.subVectors(a.to, a.from); let d = t1.length(); const mx = (L.ua + L.fa) * .995; if (d > mx) { a.to.copy(a.from).addScaledVector(t1, mx / d); d = mx; } if (d < .11) { a.to.copy(a.from).addScaledVector(t1.normalize(), .11); d = .11; } t1.normalize(); const x = (L.ua * L.ua - L.fa * L.fa + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L.ua * L.ua - x * x)); t2.copy(a.pole).addScaledVector(t1, -a.pole.dot(t1)).normalize(); const j = V().copy(a.from).addScaledVector(t1, x).addScaledVector(t2, h), n = V().copy(t2).negate();
    aim2(qu, iv.ua, V().subVectors(j, a.from), n); aim2(qf, iv.fa, V().subVectors(a.to, j), n); return j;
  }
  /* ---- แสงที่หัวไม้กับรอยไม้ ---- */
  paint(s, dt, time, name, tau) {
    const sw = s.sw, hot = sw && !sw.serve ? 1 : 0; this.heat += (hot - this.heat) * (1 - Math.exp(-(hot ? 14 : 20) * dt)); if (hot) this.tone.set(sw.seen.btn === 'hard' ? '#ff4a1c' : '#19b8ff');
    this.root.updateMatrixWorld(); const top = V(0, SPOT.top, 0).applyMatrix4(this.rk.matrixWorld), low = V(0, SPOT.low, 0).applyMatrix4(this.rk.matrixWorld), a = this.tip.set(0, SPOT.mid, 0).applyMatrix4(this.rk.matrixWorld);
    const pow = sw ? cl(sw.t / 30, .3, 1) : .5, sz = (.34 + pow * .22 + Math.sin(time * 34) * .04) * (this.heat > .02 ? 1 : 0); this.fire.position.copy(a); this.fire2.position.copy(a); this.fire.scale.setScalar(sz * .75 + .001); this.fire2.scale.setScalar(sz * 1.25 + .001); this.fire.material.color.set('#ffe9c0').lerp(this.tone, .55); this.fire2.material.color.copy(this.tone); this.fire.material.opacity = this.heat * .8; this.fire2.material.opacity = this.heat * .75;
    const T_ = this.trail, on = name !== 'ready' && !this.mood && tau > -.10 && tau < .14; for (const o of T_) o.a -= dt * 6.5; while (T_.length && T_[0].a <= 0) T_.shift(); if (on) { T_.push({ top, low, a: name.startsWith('hard') ? 1 : .55 }); if (T_.length > 11) T_.shift(); }
    const P = this.tg.attributes.position, C = this.tg.attributes.color, n = T_.length; this.arc.visible = n > 2; if (n > 2) for (let i = 0; i < this.N; i++) { const u = i / (this.N - 1) * (n - 1), k = Math.min(n - 2, u | 0), f = u - k, A = T_[Math.max(0, k - 1)], b = T_[k], c = T_[k + 1], d = T_[Math.min(n - 1, k + 2)], al = Math.max(0, b.a + (c.a - b.a) * f); ['top', 'low'].forEach((e, j) => { const m = i * 2 + j, cr = x => .5 * (2 * b[e][x] + (c[e][x] - A[e][x]) * f + (2 * A[e][x] - 5 * b[e][x] + 4 * c[e][x] - d[e][x]) * f * f + (3 * b[e][x] - A[e][x] - 3 * c[e][x] + d[e][x]) * f * f * f); P.setXYZ(m, cr('x'), cr('y'), cr('z')); C.setXYZW(m, this.tone.r * .5 + .5, this.tone.g * .5 + .5, this.tone.b * .5 + .5, al * u / (n - 1) * (j ? .10 : .72)); }); } P.needsUpdate = C.needsUpdate = true;
  }
}

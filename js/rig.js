// ตัวละคร: ปั้นจากรูปทรงง่ายๆ ลงสีแบบการ์ตูน มีเส้นขอบ   ท่าเป็นชุดตัวเลข (มือ ไม้ ตัว เท้า) แล้วคำนวณข้อศอกกับเข่าเอง
// แกนของตัวละคร: x ขวามือของเขา, y ขึ้น, z ไปข้างหน้า
import * as T from '../vendor/three.module.min.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const shared = { uRes: { value: new T.Vector2(1, 1) }, uPx: { value: 2.4 } };
const LIGHT = 'normalize(vec3(-.45,.85,.5))';
const VERT = `attribute vec3 color; varying vec3 vC,vN,vV; uniform vec2 uRes; uniform float uPx;
void main(){ vC=color; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
#ifdef LINE
 vec2 d=(projectionMatrix*viewMatrix*vec4(vN,0.)).xy; gl_Position.xy+=normalize(d+1e-5)*uPx/uRes*2.*gl_Position.w;
#endif
}`;
const FRAG = `precision highp float; varying vec3 vC,vN,vV; uniform vec3 uGlow;
void main(){
#ifdef LINE
 gl_FragColor=vec4(vC*vec3(.16,.13,.24)+vec3(.03,.02,.06),1.);
#else
 vec3 N=normalize(vN),W=normalize(vV); float d=dot(N,${LIGHT}); float s=smoothstep(.02,.08,d); float r=smoothstep(.62,.72,1.-max(dot(N,W),0.))*step(0.,N.y+.2);
 vec3 c=mix(vC*vec3(.60,.55,.80),vC,s); c+=r*.20*vec3(1.,.93,.8)+uGlow; gl_FragColor=vec4(c,1.);
#endif
 #include <colorspace_fragment>
}`;
const mats = glow => [new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...shared, uGlow: glow } }), new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...shared, uGlow: glow }, defines: { LINE: 1 }, side: T.BackSide })];

// รวมหลายรูปทรงเป็นชิ้นเดียว ลดจำนวนครั้งที่ต้องวาด
export class Mold {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, at = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0]) {
    const g = geo.index ? geo.toNonIndexed() : geo, m = new T.Matrix4().compose(V(...at), new T.Quaternion().setFromEuler(new T.Euler(...rot)), V(...scale)), nm = new T.Matrix3().getNormalMatrix(m), c = new T.Color(color), v = V(), P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(c.r, c.g, c.b); } return this;
  }
  done() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); return g; }
}
const ball = new T.SphereGeometry(1, 14, 10), cone = new T.ConeGeometry(1, 1, 7), ring = new T.TorusGeometry(1, .07, 6, 22);
const lathe = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 14);
const limb = (r1, r2, l) => lathe([[.001, -r1 * .8], [r1 * .8, -r1 * .5], [r1, 0], [(r1 + r2) / 2, l * .5], [r2, l], [r2 * .8, l + r2 * .5], [.001, l + r2 * .8]]);

export const LOOKS = {
  me: { skin: '#ffd9b8', hair: '#27366e', hair2: '#4560b8', shirt: '#ffffff', trim: '#1f6fe0', shorts: '#1f4fb0', shoe: '#ffffff', sole: '#ff5a3c', band: '#ff5a3c', eye: '#1f6fe0', frame: '#1f6fe0', style: 'spike' },
  rival: { skin: '#f7cfae', hair: '#e9e4f2', hair2: '#b9a9d6', shirt: '#2a2333', trim: '#e02f4f', shorts: '#e02f4f', shoe: '#2a2333', sole: '#ffffff', band: '#2a2333', eye: '#e02f4f', frame: '#e02f4f', style: 'long' },
};
const UA = .28, FA = .27, TH = .43, SH = .43;
function models(L) {
  const m = {};
  m.hips = new Mold().add(lathe([[.001, -.10], [.13, -.09], [.175, 0], [.165, .10], [.14, .15], [.001, .16]]), L.shorts, [0, 0, 0], [1, 1, .78]).done();
  m.chest = new Mold().add(lathe([[.001, 0], [.145, .01], [.165, .12], [.205, .27], [.195, .36], [.10, .425], [.06, .45], [.001, .45]]), L.shirt, [0, 0, 0], [1, 1, .72])
    .add(lathe([[.150, .035], [.162, .04], [.170, .085], [.158, .09]]), L.trim, [0, 0, 0], [1.02, 1, .75]).add(ball, L.trim, [.185, .33, 0], [.075, .08, .08]).add(ball, L.trim, [-.185, .33, 0], [.075, .08, .08]).add(limb(.055, .05, .08), L.skin, [0, .43, 0]).done();
  const h = new Mold().add(ball, L.skin, [0, .2, 0], [.175, .195, .18]).add(ball, L.skin, [0, .10, .045], [.10, .08, .10]);
  for (const s of [-1, 1]) { h.add(ball, '#ffffff', [s * .072, .20, .155], [.040, .052, .022], [0, s * .32, 0]).add(ball, L.eye, [s * .070, .196, .170], [.026, .042, .014], [0, s * .32, 0]).add(ball, '#1a1424', [s * .069, .192, .179], [.014, .026, .008], [0, s * .32, 0]).add(ball, '#ffffff', [s * .069 - .009, .212, .184], [.008, .010, .006]).add(ball, L.hair2, [s * .075, .268, .160], [.046, .010, .016], [0, s * .32, s * (L.style === 'long' ? -.32 : -.22)]).add(ball, L.skin, [s * .178, .19, 0], [.024, .042, .032]); }
  h.add(ball, '#b5564e', [0, .092, .142], [.026, .009, .012]);
  h.add(ball, L.hair, [0, .235, -.028], [.195, .195, .190]);
  if (L.style === 'spike') { h.add(lathe([[.178, -.022], [.189, -.02], [.191, .02], [.180, .022]]), L.band, [0, .275, .0], [1, 1, 1.02], [-.10, 0, 0]); for (const [x, y, z, rx, rz, s] of [[0, .43, .02, .35, 0, 1.1], [.10, .41, .0, .2, -.55, 1], [-.10, .41, 0, .2, .55, 1], [.06, .40, -.12, -.6, -.3, 1.15], [-.06, .40, -.12, -.6, .3, 1.15], [0, .33, -.20, -1.2, 0, 1.2], [.15, .32, -.10, -.6, -1, 1], [-.15, .32, -.10, -.6, 1, 1], [.05, .345, .165, 1.9, -.25, .7], [-.05, .345, .165, 1.9, .3, .75], [.12, .33, .12, 1.7, -.7, .6], [-.12, .33, .12, 1.7, .7, .6]]) h.add(cone, L.hair2, [x, y, z], [.082 * s, .25 * s, .070 * s], [rx, 0, rz]); }
  else { for (const [x, y, z, rx, rz, s] of [[.05, .335, .155, 2.5, -.25, 1], [-.06, .335, .155, 2.5, .28, 1.05], [.13, .30, .11, 2.7, -.35, 1.1], [-.13, .30, .11, 2.7, .35, 1.1], [0, .44, -.05, -.3, .15, .9], [.17, .14, -.03, 3.1, .1, 1.5], [-.17, .14, -.03, 3.1, -.1, 1.5]]) h.add(cone, L.hair2, [x, y, z], [.056 * s, .17 * s, .045 * s], [rx, 0, rz]); h.add(limb(.09, .035, .34), L.hair, [0, .20, -.15], [1, 1, .8], [Math.PI + .28, 0, 0]).add(ball, L.trim, [0, .20, -.175], [.07, .045, .06]); }
  m.head = h.done();
  m.ua = new Mold().add(limb(.062, .050, UA), L.skin).add(lathe([[.001, -.05], [.075, -.03], [.080, .05], [.078, .13], [.05, .135]]), L.shirt).add(lathe([[.079, .108], [.083, .11], [.082, .135], [.07, .137]]), L.trim).done();
  m.fa = new Mold().add(limb(.050, .038, FA), L.skin).add(lathe([[.040, .17], [.052, .175], [.050, .225], [.040, .23]]), L.band).add(ball, L.skin, [0, FA + .03, 0], [.048, .055, .045]).done();
  m.th = new Mold().add(limb(.088, .066, TH), L.skin).add(lathe([[.001, -.09], [.10, -.06], [.115, .08], [.118, .20], [.08, .205]]), L.shorts).add(lathe([[.117, .175], [.121, .178], [.121, .202], [.1, .206]]), L.trim).done();
  m.sh = new Mold().add(limb(.064, .044, SH), L.skin).add(lathe([[.05, .24], [.060, .245], [.054, .40], [.04, .41]]), L.shirt === '#ffffff' ? '#ffffff' : L.trim).done();
  m.foot = new Mold().add(ball, L.shoe, [0, .055, .045], [.062, .055, .125]).add(ball, L.sole, [0, .018, .045], [.066, .022, .132]).add(ball, L.trim, [0, .08, .02], [.056, .03, .05]).done();
  m.racket = new Mold().add(limb(.017, .014, .36), '#2a2333', [0, -.05, 0]).add(ring, L.frame, [0, .50, 0], [.118, .150, .16]).add(limb(.012, .010, .08), L.frame, [0, .30, 0]).done();
  return m;
}
const net = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 2; for (let i = 0; i <= 64; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 64); x.moveTo(0, i); x.lineTo(64, i); x.stroke(); } const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; };
let blob; export const softDot = () => { if (blob) return blob; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return blob = new T.CanvasTexture(c); };

/* ---------- ท่า ---------- */
// hip[x,y,z] yaw(ขวาถอยหลัง +) pitch(ก้ม +) roll(เอียงขวา +) R มือขวา D ทิศไม้ L มือซ้าย fr fl เท้าขวา ซ้าย [x,z]
const P = (hip, yaw, pitch, roll, R, D, L, fr, fl) => [...hip, yaw, pitch, roll, ...R, ...D, ...L, ...fr, ...fl];
const POSE = {
  ready: P([0, .78, 0], .1, .26, 0, [.30, 1.06, .44], [-.15, .8, .6], [-.32, 1.02, .38], [.24, -.04], [-.24, .06]),
  // แรง: ตัวเปิดกว้าง ไม้หายไปหลังตัว มือซ้ายชี้ฟ้า   นุ่ม: ตัวตรงแคบ ไม้ชูตั้งเหนือหัว   ต่างกันตั้งแต่เงา
  hardHi: P([0, .72, -.05], .95, -.34, 0, [.56, 1.42, -.34], [.55, -.05, -.85], [-.30, 1.92, .40], [.34, -.42], [-.22, .34]),
  softHi: P([0, .84, .02], .15, .04, 0, [.26, 1.80, .24], [0, 1, .05], [-.40, .98, .30], [.16, -.10], [-.14, .16]),
  hardLo: P([0, .60, 0], 1.05, .10, .10, [.74, 1.22, -.30], [.72, .62, -.35], [-.62, 1.10, .30], [.42, -.30], [-.34, .36]),
  softLo: P([0, .54, .06], -.10, .52, 0, [.42, .60, .52], [.30, -.75, .55], [-.66, 1.16, -.20], [.26, .56], [-.24, -.42]),
  endHard: P([0, .70, .10], -.75, .50, 0, [-.18, .86, .52], [-.65, -.65, .4], [-.42, .92, -.12], [.22, .42], [-.24, -.26]),
  endSoft: P([0, .74, .06], -.15, .28, 0, [.22, 1.22, .62], [0, .55, .85], [-.45, 1.02, .1], [.20, .30], [-.22, -.16]),
  endLift: P([0, .72, .04], -.35, .08, 0, [.05, 1.62, .46], [-.35, .9, -.1], [-.48, 1.0, .05], [.20, .40], [-.22, -.26]),
  trip: P([.05, .52, 0], .5, .55, .55, [.62, 1.18, .30], [.8, .6, .2], [-.66, 1.24, .25], [.52, .16], [-.34, -.22]),
  win: P([0, .88, 0], 0, -.12, 0, [.36, 1.86, .1], [.1, 1, 0], [-.34, 1.84, .1], [.2, 0], [-.2, 0]),
  lose: P([0, .70, 0], 0, .62, 0, [.26, .52, .34], [0, -.9, .4], [-.26, .54, .34], [.18, 0], [-.18, 0]),
  serve: P([0, .82, 0], .55, .14, 0, [.46, .72, -.22], [.35, -.55, -.7], [-.10, 1.05, .42], [.2, -.22], [-.12, .22]),
};
const K = POSE.ready.length, up = V(0, 1, 0), q = new T.Quaternion(), q2 = new T.Quaternion(), e = new T.Euler(), a = V(), b = V(), c = V(), d = V(), f = V(), g = V();
const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Fighter {
  constructor(scene, look, scale = 1.14) {
    this.head = .84; this.glow = { value: new T.Color(0, 0, 0) }; this.root = new T.Group(); this.root.scale.setScalar(scale); this.size = scale; scene.add(this.root); const [m, line] = mats(this.glow), G = models(look); this.o = {};
    for (const [k, geo] of [['hips', G.hips], ['chest', G.chest], ['head', G.head], ['uaR', G.ua], ['uaL', G.ua], ['faR', G.fa], ['faL', G.fa], ['thR', G.th], ['thL', G.th], ['shR', G.sh], ['shL', G.sh], ['ftR', G.foot], ['ftL', G.foot], ['racket', G.racket]]) { const o = new T.Group(), body = new T.Mesh(geo, m), ln = new T.Mesh(geo, line); body.frustumCulled = ln.frustumCulled = false; o.add(ln, body); this.root.add(o); this.o[k] = o; }
    const str = new T.Mesh(new T.CircleGeometry(1, 20), new T.MeshBasicMaterial({ map: net(), transparent: true, opacity: .8, side: T.DoubleSide, depthWrite: false })); str.position.y = .5; str.scale.set(.115, .147, 1); this.o.racket.add(str);
    this.o.head.scale.setScalar(this.head);
    this.fire = new T.Sprite(new T.SpriteMaterial({ map: softDot(), blending: T.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, opacity: 0 })); scene.add(this.fire);
    this.fire2 = new T.Sprite(new T.SpriteMaterial({ map: softDot(), transparent: true, depthWrite: false, depthTest: false, opacity: 0 })); this.fire2.renderOrder = -1; scene.add(this.fire2);
    this.shade = new T.Mesh(new T.CircleGeometry(.42, 20), new T.MeshBasicMaterial({ color: '#0d1a33', transparent: true, opacity: .34, depthWrite: false })); this.shade.rotation.x = -Math.PI / 2; this.shade.position.y = .012; scene.add(this.shade);
    this.v = Float32Array.from(POSE.ready); this.g = new Float32Array(K); this.step = 0; this.hit = null; this.mood = ''; this.air = 0; this.heat = 0; this.tone = new T.Color();
  }
  swing(ev) { this.hit = { t: 0, x: ev.x, y: ev.h, z: ev.z, end: ev.kind === 'smash' || ev.kind === 'drive' || ev.kind === 'whip' ? 'endHard' : ev.kind === 'drop' || ev.kind === 'net' ? 'endSoft' : 'endLift', low: ev.h < 1.3 }; }
  // s = สถานะจากกติกา (ตำแหน่งที่เกลี่ยแล้ว)   side = 1 หันเข้าจอ, -1 หันออก
  update(s, side, dt, time) {
    const G = this.g, sw = s.sw, v = Math.hypot(s.vx, s.vz); let rate = 13, name = 'ready', lift = 0;
    if (this.mood) { name = this.mood; rate = 9; if (name === 'win') lift = Math.abs(Math.sin(time * 7)) * .22; }
    else if (s.trip > 0) { name = 'trip'; rate = 16; }
    else if (this.hit) { name = this.hit.end; rate = this.hit.t < .05 ? 60 : 15; }
    else if (sw?.serve) { name = 'serve'; }
    else if (sw) { const h = sw.m ? sw.m.y : 1.5; name = sw.seen.btn + (h > 1.55 ? 'Hi' : 'Lo'); rate = 17; if (h > 2.2 && s.left < 13) lift = (h - 2.2) * 1.05 * Math.sin((1 - s.left / 13) * Math.PI / 2); }
    G.set(POSE[name]);
    if (sw && !sw.serve && !this.mood && !this.hit) { // เอนตัวและชี้มือซ้ายไปทางที่เห็นว่าเล็ง
      const x = sw.seen.x, y = sw.seen.y; G[0] += x * .15; G[5] += x * .44; G[3] -= x * .42; G[12] += x * .55; G[14] += Math.abs(x) * .1; if (sw.seen.btn === 'soft' && y < -.25) { G[6] += .10; G[8] -= .34; G[11] -= .7; G[4] -= .14; }
    }
    { const x = sw && !sw.serve && !this.mood ? -sw.seen.x * .75 : 0; this.gaze = (this.gaze || 0) + (x - (this.gaze || 0)) * (1 - Math.exp(-14 * dt)); } // หันมองทางที่เห็นว่าเล็ง
    // วิ่ง: ก้าวเท้าตามความเร็วและทิศจริงเทียบกับทางที่หัน
    const fx = s.vx * side, fz = -s.vz * side; if (v > .5 && !this.hit && name !== 'trip') { this.step += dt * (5 + v * 2.6); const w = cl(v / 3.7, 0, 1), sn = Math.sin(this.step), k = .36 * w, ux = fx / v, uz = fz / v; G[15] = .15 + ux * sn * k; G[16] = uz * sn * k; G[17] = -.15 - ux * sn * k; G[18] = -uz * sn * k; this.up = [Math.max(0, Math.cos(this.step)) * .17 * w, Math.max(0, -Math.cos(this.step)) * .17 * w]; G[4] += uz * .16; G[5] += ux * .14; G[1] += Math.abs(Math.cos(this.step)) * .035; } else { this.up = [0, 0]; if (name === 'ready') G[1] += Math.sin(time * 6) * .012; }
    const k = 1 - Math.exp(-rate * dt); for (let i = 0; i < K; i++) this.v[i] += (G[i] - this.v[i]) * k;
    this.air += (lift - this.air) * (1 - Math.exp(-(lift > this.air ? 22 : 9) * dt));
    this.root.position.set(s.x, this.air, s.z); this.root.rotation.y = side > 0 ? Math.PI : 0; this.root.updateMatrixWorld();
    this.shade.position.x = s.x; this.shade.position.z = s.z; this.shade.scale.setScalar(1 - this.air * .4);
    this.solve(s, side); if (this.hit && (this.hit.t += dt) > .30) this.hit = null;
    // สีไฟที่ไม้: แดงส้ม = ง้างแรง, ฟ้า = ง้างนุ่ม   เห็นได้แม้ตัวเล็ก
    const hot = sw && !sw.serve ? 1 : 0; this.heat += (hot - this.heat) * (1 - Math.exp(-(hot ? 14 : 20) * dt)); if (hot) this.tone.set(sw.seen.btn === 'hard' ? '#ff4a1c' : '#19b8ff');
    this.o.racket.getWorldPosition(a); b.set(0, .5, 0).applyQuaternion(this.o.racket.getWorldQuaternion(q)).multiplyScalar(this.size); a.add(b); this.tip = this.tip || V(); this.tip.copy(a);
    const pow = sw ? cl(sw.t / 30, .3, 1) : .5, sz = (.62 + pow * .42 + Math.sin(time * 34) * .07) * (this.heat > .02 ? 1 : 0); this.fire.position.copy(a); this.fire2.position.copy(a); this.fire.scale.setScalar(sz * .75 + .001); this.fire2.scale.setScalar(sz * 1.25 + .001); this.fire.material.color.set('#ffe9c0').lerp(this.tone, .55); this.fire2.material.color.copy(this.tone); this.fire.material.opacity = this.heat * .9; this.fire2.material.opacity = this.heat * .85;
  }
  bone(o, from, to, back) { d.subVectors(to, from).normalize(); q.setFromUnitVectors(up, d); if (back) { f.copy(back).applyQuaternion(q2.copy(q).invert()); q.multiply(q2.setFromAxisAngle(up, Math.atan2(f.x, f.z))); } o.position.copy(from); o.quaternion.copy(q); }
  // สองท่อนต่อกัน: หาจุดข้อพับจากต้น ปลาย และทิศที่อยากให้งอ
  two(o1, o2, from, to, l1, l2, pole) {
    c.subVectors(to, from); let L = c.length(); const mx = (l1 + l2) * .995; if (L > mx) { to.copy(from).addScaledVector(c, mx / L); c.subVectors(to, from); L = mx; } c.divideScalar(L || 1);
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L || 1), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); g.copy(pole).addScaledVector(c, -pole.dot(c)).normalize(); const j = V().copy(from).addScaledVector(c, x).addScaledVector(g, h);
    this.bone(o1, from, j, pole); this.bone(o2, j, to, pole); return j;
  }
  solve(s, side) {
    const v = this.v, o = this.o, X = -1, hip = V(v[0] * X, v[1], v[2]);
    const tq = new T.Quaternion().setFromEuler(e.set(v[4], -v[3], v[5], 'YXZ')), hq = new T.Quaternion().setFromEuler(e.set(v[4] * .3, -v[3] * .5, v[5] * .4, 'YXZ'));
    o.hips.position.copy(hip); o.hips.quaternion.copy(hq);
    const chest = V(0, .11, 0).applyQuaternion(hq).add(hip); o.chest.position.copy(chest); o.chest.quaternion.copy(tq);
    const neck = V(0, .455, 0).applyQuaternion(tq).add(chest); o.head.position.copy(neck); o.head.quaternion.setFromEuler(e.set(v[4] * .15 - .06 + (this.mood === 'lose' ? .5 : 0), -v[3] * .12 + (this.gaze || 0), v[5] * .5, 'YXZ'));
    const sR = V(.2 * X, .335, 0).applyQuaternion(tq).add(chest), sL = V(-.2 * X, .335, 0).applyQuaternion(tq).add(chest), hR = V(v[6] * X, v[7], v[8]), hL = V(v[12] * X, v[13], v[14]), D = V(v[9] * X, v[10], v[11]).normalize();
    // จังหวะโดนลูก: ดึงหัวไม้ไปหาลูกจริงบนจอ
    if (this.hit && this.hit.t < .07) { const w = 1 - this.hit.t / .07, p = this.root.worldToLocal(V(this.hit.x, this.hit.y, this.hit.z)); const dir = V().subVectors(p, sR).normalize(); D.lerp(dir, w).normalize(); hR.lerp(V().copy(p).addScaledVector(dir, -.5), w); }
    this.two(o.uaR, o.faR, sR, hR, UA, FA, V(.7 * X, -.6, -.4)); this.two(o.uaL, o.faL, sL, hL, UA, FA, V(-.7 * X, -.6, -.3));
    o.racket.position.copy(hR).addScaledVector(D, .02); q.setFromUnitVectors(up, D); o.racket.quaternion.copy(q);
    for (const [n, i, u] of [['R', 15, 0], ['L', 17, 1]]) {
      const sgn = n === 'R' ? X : -X, from = V(.095 * sgn, -.04, 0).applyQuaternion(hq).add(hip), ft = V(v[i] * X, .06 + (this.up ? this.up[u] : 0) + this.air * .25, v[i + 1]);
      this.two(o['th' + n], o['sh' + n], from, ft, TH, SH, V(.18 * sgn, .1, 1)); o['ft' + n].position.set(ft.x, ft.y - .06, ft.z); o['ft' + n].rotation.set((this.up ? this.up[u] : 0) * 2.2, sgn * .22, 0);
    }
  }
}

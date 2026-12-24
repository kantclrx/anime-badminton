// โรงยิมโรงเรียนตอนเย็น คอร์ต เน็ต ลูกขนไก่ และกล้องที่อยู่นิ่ง
import * as T from '../vendor/three.module.min.js';
import { COURT, pathOf } from './flight.js';
import { Mold, softDot, shared } from './rig.js';
const { HW, HL, NET, SHORT, POST } = COURT;
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const flat = (color, o = {}) => new T.MeshBasicMaterial({ color, ...o });

export function makeScene(canvas) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }), S = new T.Scene(), cam = new T.PerspectiveCamera(25, 1, 2, 140);
  S.background = new T.Color('#1b2050');
  const box = (w, h, d, x, y, z, m) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), typeof m === 'string' ? flat(m) : m); o.position.set(x, y, z); S.add(o); return o; };
  const floor = (w, d, x, z, y, m) => { const o = new T.Mesh(new T.PlaneGeometry(w, d), typeof m === 'string' ? flat(m) : m); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); S.add(o); return o; };
  // พื้นไม้
  const wood = tex(512, 512, (x, w, h) => { x.fillStyle = '#9a6a55'; x.fillRect(0, 0, w, h); const c = ['#a5735b', '#925f4d', '#9f6c56', '#8c5a4b']; for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { x.fillStyle = c[(i * 3 + j * 5 + (i >> 1)) % 4]; x.fillRect(i * 64, j * 128 + (i % 2) * 64, 63, 127); } }); wood.wrapS = wood.wrapT = T.RepeatWrapping; wood.repeat.set(9, 9);
  floor(34, 40, 0, 0, 0, new T.MeshBasicMaterial({ map: wood }));
  // คอร์ต: สีเข้มพอให้ลูกสีขาวเด่น
  floor(HW * 2 + 2.1, HL * 2 + 2, 0, 0, .004, '#1d6f73'); floor(HW * 2, HL * 2, 0, 0, .006, '#218389');
  // แดดเย็นลอดหน้าต่างทาบพื้น
  const sun = tex(128, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,190,110,0)'); g.addColorStop(.3, 'rgba(255,190,110,.55)'); g.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = g; for (let i = 0; i < 3; i++) x.fillRect(8 + i * 40, 0, 30, h); });
  for (const [x, z] of [[-5.6, -4], [-4.6, 3.2]]) { const o = floor(4.6, 7, x, z, .012, new T.MeshBasicMaterial({ map: sun, transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending })); o.rotation.z = .5; }
  const L = .045, line = (w, d, x, z) => floor(w, d, x, z, .015, '#f4fbff');
  for (const s of [-1, 1]) { line(L, HL * 2, s * (HW - L / 2), 0); line(HW * 2, L, 0, s * (HL - L / 2)); line(HW * 2, L, 0, s * SHORT); line(L, HL - SHORT, 0, s * (HL + SHORT) / 2); line(HW * 2, L, 0, s * (HL - .76)); }
  // ผนังหลัง: เข้มช่วงล่าง หน้าต่างแดดเย็นช่วงบน
  const wall = tex(1024, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3a2f6b'); g.addColorStop(1, '#232a5e'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (const X of [70, 212, 692, 834]) { const k = x.createLinearGradient(0, 240, 0, 385); k.addColorStop(0, '#d9607a'); k.addColorStop(.6, '#f58a5e'); k.addColorStop(1, '#ffc07a'); x.fillStyle = '#181b4a'; x.fillRect(X - 6, 236, 132, 152); x.fillStyle = k; x.fillRect(X, 242, 120, 140); x.fillStyle = 'rgba(120,50,110,.55)'; x.beginPath(); x.ellipse(X + 30 + X % 47, 382, 50, 26, 0, Math.PI, 0); x.fill(); x.fillStyle = '#181b4a'; x.fillRect(X + 57, 242, 6, 140); x.fillRect(X, 306, 120, 5); }
    x.fillStyle = '#1b2152'; x.fillRect(0, 412, w, 100); x.fillStyle = '#ff8a4c'; x.fillRect(0, 406, w, 6);
  });
  const w1 = new T.Mesh(new T.PlaneGeometry(26, 9), new T.MeshBasicMaterial({ map: wall })); w1.position.set(0, 4.5, -11.5); S.add(w1);
  for (const s of [-1, 1]) { const w2 = new T.Mesh(new T.PlaneGeometry(26, 9), new T.MeshBasicMaterial({ map: wall, color: '#a9a2d8' })); w2.position.set(s * 10, 4.5, 1.5); w2.rotation.y = -s * Math.PI / 2; S.add(w2); }
  // ป้ายชมรมกับม้านั่ง
  const sign = new T.Mesh(new T.PlaneGeometry(3.6, .54), new T.MeshBasicMaterial({ map: tex(768, 114, (x, w, h) => { x.fillStyle = '#e8485b'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffd9a0'; x.fillRect(0, 0, w, 7); x.fillRect(0, h - 7, w, 7); x.fillStyle = '#fff'; x.font = '800 62px Kanit, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BADMINTON CLUB', w / 2, h / 2 + 3); }) })); sign.position.set(6.55, 1.22, -11.4); S.add(sign);
  for (const x of [-6.6, 6.6]) { box(3.6, .1, .5, x, .5, -10.4, '#c98a5e'); box(.1, .5, .4, x - 1.5, .25, -10.4, '#2b2a5a'); box(.1, .5, .4, x + 1.5, .25, -10.4, '#2b2a5a'); }
  box(.42, .3, .3, -7.3, .7, -10.4, '#e8485b'); box(.42, .3, .3, 5.8, .7, -10.4, '#3a8bff'); 
  // เน็ต
  const mesh = tex(64, 64, x => { x.clearRect(0, 0, 64, 64); x.strokeStyle = 'rgba(20,20,50,.95)'; x.lineWidth = 5; x.strokeRect(0, 0, 64, 64); }); mesh.wrapS = mesh.wrapT = T.RepeatWrapping; mesh.repeat.set(70, 9);
  const nt = new T.Mesh(new T.PlaneGeometry(POST * 2, .76), new T.MeshBasicMaterial({ map: mesh, transparent: true, side: T.DoubleSide, opacity: .62, depthWrite: false })); nt.position.set(0, NET - .38, 0); S.add(nt);
  box(POST * 2, .075, .03, 0, NET - .03, 0, '#ffffff'); for (const s of [-1, 1]) { const p = new T.Mesh(new T.CylinderGeometry(.04, .05, NET + .03, 10), flat('#ffb23d')); p.position.set(s * POST, NET / 2, 0); S.add(p); box(.4, .08, .5, s * POST, .04, 0, '#2b2a5a'); }

  // ลูกขนไก่: ใหญ่กว่าจริงให้เห็นบนมือถือ
  const bird = new T.Group(); { const g = new Mold().add(new T.SphereGeometry(1, 12, 9), '#ffffff', [0, .02, 0], [.034, .034, .034]).add(new T.CylinderGeometry(.036, .034, .018, 12), '#ff5a3c', [0, -.008, 0]).add(new T.CylinderGeometry(.036, .072, .10, 12, 1, true), '#ffffff', [0, -.065, 0]).done(); bird.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))); const ln = new T.Mesh(g, flat('#141433', { side: T.BackSide })); ln.scale.setScalar(1.22); ln.position.y = .008; bird.add(ln); } S.add(bird);
  // ลูกเงาของ Twin Shot: หน้าตาเหมือนลูกจริงทุกอย่าง ยกเว้นไม่มีเงาบนพื้น
  const twin = bird.clone(); twin.children.forEach(m => { m.material = m.material.clone(); m.material.transparent = true; }); twin.visible = false; S.add(twin);
  const halo = new T.Sprite(new T.SpriteMaterial({ map: softDot(), transparent: true, depthWrite: false, opacity: .5 })); halo.scale.setScalar(.62); S.add(halo);
  const shade = new T.Mesh(new T.CircleGeometry(.13, 18), flat('#081430', { transparent: true, opacity: .55, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.y = .03; S.add(shade);
  // หางลูก
  const N = 20, tp = new Float32Array(N * 6), tc = new Float32Array(N * 8), ti = []; for (let i = 0; i < N - 1; i++) ti.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(tp, 3)); tg.setAttribute('color', new T.BufferAttribute(tc, 4)); tg.setIndex(ti); const trail = new T.Mesh(tg, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide })); trail.frustumCulled = false; S.add(trail);
  let hist = [], hot = new T.Color('#fff');
  const ringMat = c => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide });
  const ring = (r0, r1, c, y) => { const o = new T.Mesh(new T.RingGeometry(r0, r1, 40), ringMat(c)); o.rotation.x = -Math.PI / 2; o.position.y = y; S.add(o); return o; };
  const land = ring(.24, .32, '#ffe14d', .035), land2 = ring(.93, 1, '#ffe14d', .034), landB = ring(.24, .32, '#ffe14d', .035), landB2 = ring(.93, 1, '#ffe14d', .034), glow = [0, 1].map(() => ring(.62, .78, '#ffffff', .032)), aimR = ring(.26, .36, '#7dff9b', .036), aimDot = ring(0, .09, '#7dff9b', .036), foot = ring(.52, .60, '#ffffff', .033), foot2 = ring(.95, 1, '#ffffff', .034);

  // ลูกศรหน้าเท้า: ทิศที่อีกฝ่ายเห็นว่ากำลังเล็ง (ตามหลังใจจริง)
  const arrows = [0, 1].map(() => { const h = new T.Shape([[-.13, 0], [-.13, .55], [-.34, .55], [0, 1.05], [.34, .55], [.13, .55], [.13, 0]].map(p => new T.Vector2(...p))), g = new T.ShapeGeometry(h); g.rotateX(-Math.PI / 2); const o = new T.Mesh(g, ringMat('#ffffff')); o.position.y = .037; o.visible = false; S.add(o); return o; });
  // ฝุ่น ประกาย เส้นพลัง
  const fx = []; const spark = (x, y, z, color, size, life = .28) => { let o = fx.find(f => f.t >= f.life); if (!o) { if (fx.length > 26) return; const s = new T.Sprite(new T.SpriteMaterial({ map: softDot(), transparent: true, depthWrite: false })); S.add(s); fx.push(o = { s }); } Object.assign(o, { t: 0, life, size, vx: 0, vy: 0, vz: 0 }); o.s.position.set(x, y, z); o.s.material.color.set(color); o.s.visible = true; return o; };
  const star = tex(128, 128, x => { x.translate(64, 64); x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 20; i++) { const r = i % 2 ? 20 : (i % 4 ? 44 : 62), a = i * Math.PI / 10; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); });
  const boom = new T.Sprite(new T.SpriteMaterial({ map: star, transparent: true, depthWrite: false, depthTest: false })); boom.visible = false; let bt = 9, bs = 1; S.add(boom);

  let pr = 1; const v = new T.Vector3(), close = new T.PerspectiveCamera(24, 2, .1, 20); close.tint = new T.Color();
  const api = {
    R, S, cam, arrows, land, land2, landB, landB2, glow, aimR, aimDot, foot, foot2,
    view: [{ fov: 12, pitch: .25 }, { fov: 20, pitch: .5 }], // [แนวนอน, แนวตั้ง]
    // กล้องอยู่นิ่ง: ถอยให้พอดีกับจอ เห็นทั้งคอร์ตเสมอ
    fit(w, h, ratio) {
      pr = ratio; R.setPixelRatio(pr); R.setSize(w, h, false); shared.uRes.value.set(w * pr, h * pr); shared.uPx.value = 1.35 * pr; cam.aspect = w / h; const tall = w < h, view = api.view[+tall]; cam.fov = view.fov; cam.updateProjectionMatrix();
      const pitch = view.pitch, look = new T.Vector3(0, tall ? .4 : 1.05, tall ? .3 : .35), pts = [[-HW - .35, 0, HL + .15], [HW + .35, 0, HL + .15], [-HW - .3, 0, -HL], [HW + .3, 0, -HL], [0, 3.2, -HL], [0, 0, HL + .55]]; let lo = 8, hi = 90;
      for (let i = 0; i < 18; i++) { const d = (lo + hi) / 2; cam.position.set(0, look.y + Math.sin(pitch) * d, look.z + Math.cos(pitch) * d); cam.lookAt(look); cam.updateMatrixWorld(); const ok = pts.every(p => { v.set(...p).project(cam); return Math.abs(v.x) < .98 && v.y > -.985 && v.y < .97; }); if (ok) hi = d; else lo = d; }
    },
    toGround(px, py) { const r = R.domElement.getBoundingClientRect(); v.set((px - r.left) / r.width * 2 - 1, 1 - (py - r.top) / r.height * 2, .5).unproject(cam).sub(cam.position); if (v.y > -1e-3) v.y = -1e-3; const k = -cam.position.y / v.y; return { x: cam.position.x + v.x * k, z: Math.max(-40, cam.position.z + v.z * k) }; },
    toScreen(x, y, z) { v.set(x, y, z).project(cam); return [(v.x + 1) / 2 * 100, (1 - v.y) / 2 * 100]; },
    shot(kind, power, slice, tint) { hot.set(tint || (slice ? '#b48bff' : kind === 'smash' ? '#ff7a3c' : kind === 'drive' || kind === 'whip' ? '#ffd23d' : '#dff6ff')); hist = []; },
    ghost(p, vel, op) { twin.visible = !!p && op > .02; if (!twin.visible) return; twin.position.set(p.x, p.y, p.z); twin.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.copy(vel).normalize()); twin.scale.setScalar(1.75 * (p.z < 0 ? 1 + Math.min(1, -p.z / 6) * .3 : 1)); twin.children.forEach(m => { m.material.opacity = op; }); },
    hit(e) { const big = e.kind === 'smash' ? 1.7 : e.kind === 'drive' || e.kind === 'whip' ? 1.25 : .8; boom.position.set(e.x, e.h, e.z); boom.material.color.copy(hot); boom.material.rotation = e.x * 3 + e.h; bs = big; bt = 0; boom.visible = true; },
    dust(x, z, n = 4, color = '#ffe9cf') { for (let i = 0; i < n; i++) { const a = i / n * 6.28 + x, o = spark(x, .1, z, color, .45, .4); if (o) { o.vx = Math.cos(a) * 1.4; o.vz = Math.sin(a) * 1.4; o.vy = .5; } } },
    // ลูกบนจอ
    bird(p, sh, dt, moving, lost) {
      bird.visible = halo.visible = shade.visible = !!p; if (!p) { trail.visible = false; hist = []; return; }
      bird.position.set(p.x, p.y, p.z); halo.position.copy(bird.position); shade.position.x = p.x; shade.position.z = p.z; shade.scale.setScalar(Math.max(.6, 1.5 - p.y * .16)); const far = p.z < 0 ? 1 + Math.min(1, -p.z / 6) * .3 : 1; bird.scale.setScalar(1.75 * far);
      if (moving) { v.set(sh.vx, sh.vy, sh.vz).normalize(); bird.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v); hist.unshift(bird.position.clone()); if (hist.length > N) hist.pop(); } else { bird.quaternion.identity(); bird.rotation.x = 2.7; hist = []; }
      if (lost) { bird.visible = halo.visible = false; hist = []; } shade.material.opacity = lost ? .85 : .55; if (lost) shade.scale.setScalar(1.7); // Vanish: เหลือแต่เงาบนพื้น
      trail.visible = hist.length > 2; if (!trail.visible) return; const side = new T.Vector3(), dir = new T.Vector3(), eye = new T.Vector3();
      for (let i = 0; i < N; i++) { const a = hist[Math.min(i, hist.length - 1)], b = hist[Math.min(i + 1, hist.length - 1)]; dir.subVectors(a, b); if (dir.lengthSq() > 1e-7 || i === 0) { eye.subVectors(cam.position, a); side.crossVectors(dir, eye).normalize(); } const k = 1 - i / N, w = .085 * k * far; tp.set([a.x + side.x * w, a.y + side.y * w, a.z + side.z * w, a.x - side.x * w, a.y - side.y * w, a.z - side.z * w], i * 6); const al = k * .85; tc.set([hot.r, hot.g, hot.b, al, hot.r, hot.g, hot.b, al], i * 8); }
      tg.attributes.position.needsUpdate = tg.attributes.color.needsUpdate = true;
    },
    tick(dt) { for (const f of fx) { if (f.t >= f.life) { f.s.visible = false; continue; } f.t += dt; const k = f.t / f.life; f.s.position.x += f.vx * dt; f.s.position.y += f.vy * dt; f.s.position.z += f.vz * dt; f.s.scale.setScalar(f.size * (.5 + k)); f.s.material.opacity = (1 - k) * .7; } if (bt < .16) { bt += dt; const k = bt / .16; boom.scale.setScalar(bs * (.55 + k * .75)); boom.material.opacity = 1 - k * k; } else boom.visible = false; },
    draw() { R.render(S, cam); },
    // ภาพตัดเข้าท่า: กล้องอีกตัวจ่อหน้าคนใช้ท่า วาดเฉพาะแถบกลางจอ   k = 0..1 เวลาที่ผ่านไป
    cutIn(rig, face, color, k) {
      const W = R.domElement.width / pr, H = R.domElement.height / pr, h = H * .46, y = H * .27, seen = [], bg = S.background; for (const o of S.children) if (o !== rig.root) { seen.push([o, o.visible]); o.visible = false; }
      close.aspect = W / h; const d = (W < H ? 2.9 : 2.1) - k * .25; close.position.set(face.x - .55, face.y - .06, face.z - face.s * d); close.lookAt(face.x + (W < H ? 0 : .42), face.y - .02, face.z); close.updateProjectionMatrix(); S.background = close.tint.set(color).multiplyScalar(.42);
      R.setScissorTest(true); R.setScissor(0, y, W, h); R.setViewport(0, y, W, h); R.render(S, close); R.setScissorTest(false); R.setViewport(0, 0, W, H); S.background = bg; for (const [o, was] of seen) o.visible = was;
    },
  };
  return api;
}

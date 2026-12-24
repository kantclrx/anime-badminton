// รูปร่างนักแบด: โมเดล VRoid (CC0) ที่แปลงแล้วใน assets/player.*   ไฟล์นี้รู้แค่กระดูกกับสี ไม่รู้จักท่า
import * as T from '../vendor/three.module.min.js';
export const shared = { uRes: { value: new T.Vector2(1, 1) }, uPx: { value: 2.4 } };
const at = f => new URL('../assets/' + f, import.meta.url).href;
let D = null;
export async function loadBody() {
  if (D) return D;
  const [buf, tex] = await Promise.all([fetch(at('player.bin')).then(r => { if (!r.ok) throw new Error('player.bin ' + r.status); return r.arrayBuffer(); }), new T.TextureLoader().loadAsync(at('player.webp'))]);
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n, geo = {};
  for (const [k, p] of Object.entries(head.parts)) {
    const g = geo[k] = new T.BufferGeometry(), A = (C, off, len, size, norm) => new T.BufferAttribute(new C(buf.slice(o + off, o + off + len * C.BYTES_PER_ELEMENT)), size, norm);
    g.setAttribute('position', A(Int16Array, p.p, p.v * 3, 3)); g.setAttribute('nk', A(Int8Array, p.n, p.v * 4, 4)); g.setAttribute('uv', A(Uint16Array, p.t, p.v * 2, 2, true)); g.setAttribute('bi', A(Uint8Array, p.j, p.v * 4, 4)); g.setAttribute('bw', A(Uint8Array, p.w, p.v * 4, 4, true)); g.setIndex(A(Uint16Array, p.i, p.f, 1));
  }
  tex.flipY = false; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter;
  return D = { bones: head.bones, scale: head.scale, geo, tex };
}
// ชิ้น: 0 ผิว 1 หน้า 2 ผม 3 เสื้อ 4 กางเกง 5 ถุงเท้า 6 รองเท้า 7 ผ้าคาดหัว 8 สายรัดข้อมือ 9 ม่านตา 10 ปากตา 11 คิ้ว
const VERT = n => `attribute vec4 nk,bi,bw; varying vec2 vU; varying vec3 vN,vV,vR; varying float vK; uniform vec4 uB[${n * 3}]; uniform float uS,uPx; uniform vec2 uRes;
void main(){ vec4 p=vec4(position*uS,1.); vR=p.xyz; vU=uv; vK=nk.w; ivec4 b=ivec4(bi+.5)*3;
 vec4 r0=uB[b.x]*bw.x+uB[b.y]*bw.y+uB[b.z]*bw.z+uB[b.w]*bw.w, r1=uB[b.x+1]*bw.x+uB[b.y+1]*bw.y+uB[b.z+1]*bw.z+uB[b.w+1]*bw.w, r2=uB[b.x+2]*bw.x+uB[b.y+2]*bw.y+uB[b.z+2]*bw.z+uB[b.w+2]*bw.w;
 vec3 q=vec3(dot(r0,p),dot(r1,p),dot(r2,p)), m=nk.xyz/127., N=vec3(dot(r0.xyz,m),dot(r1.xyz,m),dot(r2.xyz,m)); vN=normalize(mat3(modelMatrix)*N); vec4 w=modelMatrix*vec4(q,1.); vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
#ifdef LINE
 vec2 d=(projectionMatrix*viewMatrix*vec4(vN,0.)).xy; gl_Position.xy+=normalize(d+1e-5)*uPx/uRes*2.*gl_Position.w; if(vK>8.5) gl_Position=vec4(2.,2.,2.,1.);
#endif
}`;
const FRAG = `precision highp float; varying vec2 vU; varying vec3 vN,vV,vR; varying float vK; uniform sampler2D map; uniform vec3 uC[12],uTrim,uSole,uGlow;
void main(){ int k=int(vK+.5); vec4 t=texture2D(map,vU); vec3 c=uC[k]; float ax=abs(vR.x), flat_=0.;
 if(k<=2||k>=9) { if(t.a<.42) discard; }
 if(k<=1||k==10) c=t.rgb*c; else if(k==2) c*=mix(.62,1.18,smoothstep(.2,.95,t.r)); else if(k==9) c=mix(t.rgb,c*(.45+t.g*1.5),.8);
 else if(k==3) { float side=step(.098,ax)*step(vR.y,1.30)*step(ax,.2); c=mix(c,uTrim,max(side,max(step(.288,ax),step(vR.y,.945)))); c=mix(c,uTrim,step(1.30,vR.y+ax*.55)*step(vR.y+ax*.55,1.335)*step(ax,.16)); }
 else if(k==4) c=mix(c,uTrim,max(step(.150,ax),step(vR.y,.672)));
 else if(k==5) c=mix(c,uTrim,step(.235,vR.y)*step(vR.y,.252));
 else if(k==6) c=vR.y<.026?uSole:mix(c,uTrim,step(.045,vR.y)*step(vR.y,.07)*step(-.06,vR.z)*step(vR.z,.03));
#ifdef LINE
 gl_FragColor=vec4(c*vec3(.20,.15,.26)+vec3(.02,.012,.05),1.);
#else
 vec3 N=normalize(vN),W=normalize(vV); float d=dot(N,normalize(vec3(-.45,.85,.5))); float s=smoothstep(.0,.07,d); if(k==1||k>=9) s=max(s,.7);
 float r=smoothstep(.66,.76,1.-max(dot(N,W),0.))*step(0.,N.y+.2); if(k==1||k>=9) r=0.;
 c=mix(c*vec3(.62,.55,.78),c,s)+r*.16*vec3(1.,.93,.8)+uGlow; gl_FragColor=vec4(c,1.);
#endif
 #include <colorspace_fragment>
}`;
// หนึ่งคน: สองชิ้นวาด (ตัว ผม) กับกระดูกชุดเดียว
export class Body {
  constructor(look) {
    this.bones = D.bones; const n = this.n = D.bones.length; this.B = new Float32Array(n * 12); this.group = new T.Group(); this.id = Object.fromEntries(D.bones.map((b, i) => [b.n, i])); this.rest = D.bones.map(b => new T.Vector3(...b.w));
    this.q = D.bones.map(() => new T.Quaternion()); this.p = this.rest.map(v => v.clone()); this.kids = D.bones.map((b, i) => i).filter(i => D.bones[i].n.startsWith('hair'));
    const C = c => new T.Color(c), u = { ...shared, uB: { value: this.B }, uS: { value: D.scale }, map: { value: D.tex }, uGlow: { value: this.glow = new T.Color(0, 0, 0) }, uTrim: { value: C(look.trim) }, uSole: { value: C(look.sole) }, uC: { value: [look.skin, look.skin, look.hair, look.shirt, look.shorts, look.sock, look.shoe, look.band, look.band, look.eye, '#ffffff', look.hair].map(C) } };
    const v = VERT(n), m = new T.ShaderMaterial({ vertexShader: v, fragmentShader: FRAG, uniforms: u, side: T.DoubleSide }), l = new T.ShaderMaterial({ vertexShader: v, fragmentShader: FRAG, uniforms: u, defines: { LINE: 1 }, side: T.BackSide });
    for (const g of [D.geo.base, D.geo[look.cut]]) for (const x of [l, m]) { const o = new T.Mesh(g, x); o.frustumCulled = false; this.group.add(o); }
  }
  // ตำแหน่งของกระดูกตามแม่ แล้วหมุนเอง
  place(i, quat) { const b = this.bones[i], P = this.p[i]; if (b.p >= 0) P.copy(this.rest[i]).sub(this.rest[b.p]).applyQuaternion(this.q[b.p]).add(this.p[b.p]); this.q[i].copy(quat); return P; }
  flush() {
    const B = this.B; for (let i = 0; i < this.n; i++) {
      const { x, y, z, w } = this.q[i], p = this.p[i], r = this.rest[i], o = i * 12, a = 1 - 2 * (y * y + z * z), b = 2 * (x * y - z * w), c = 2 * (x * z + y * w), d = 2 * (x * y + z * w), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z - x * w), g = 2 * (x * z - y * w), h = 2 * (y * z + x * w), k = 1 - 2 * (x * x + y * y);
      B[o] = a; B[o + 1] = b; B[o + 2] = c; B[o + 3] = p.x - (a * r.x + b * r.y + c * r.z); B[o + 4] = d; B[o + 5] = e; B[o + 6] = f; B[o + 7] = p.y - (d * r.x + e * r.y + f * r.z); B[o + 8] = g; B[o + 9] = h; B[o + 10] = k; B[o + 11] = p.z - (g * r.x + h * r.y + k * r.z);
    }
  }
}

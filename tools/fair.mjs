// node tools/fair.mjs mouse stick 80   (CAP=1 = ไม่จำกัดขอบจอย)
// คอมกับมือถือ: ผู้เล่นฝีมือเท่ากัน ต่างแค่ความคลาดเคลื่อนของการเล็ง
// เมาส์: คลาดเล็กน้อย   จอย: นิ้วโป้งคลาดราว 12-18% ของระยะดัน   ปุ่ม: 8 ทิศที่ .72   เล่นสลับที่นั่งครึ่งหนึ่ง
import {newWorld,step} from '../js/sim.js';import {Bot} from '../js/bot.js';import {pack,unpack} from '../js/net.js';
const cl=v=>Math.max(-1,Math.min(1,v));
const CAP=+(process.env.CAP||.92);const dev={mouse:.03,stick:.15,stickBad:.25,keys:'k'};
class P{constructor(i,d,s){this.b=new Bot(i,'hard',s);this.d=dev[d];this.k=null;this.r=()=>(s=(s*16807)%2147483647)/2147483647;s=s*7+13}
 step(w){const q=this.b.step(w);const sw=w.p[this.b.i].sw||q.hard||q.soft;if(!sw)return q;const key=q.x+','+q.y;if(this.k!==key){this.k=key;const n=()=>{let a=0;for(let i=0;i<6;i++)a+=this.r();return(a-3)/.707};this.e=[n(),n()]}
  if(this.d==='k'){const l=Math.hypot(q.x,q.y);if(l<.25)return{...q,x:0,y:0};const a=Math.round(Math.atan2(q.y,q.x)/(Math.PI/4))*Math.PI/4;const f=v=>Math.abs(v)<1e-6?0:v;return{...q,x:f(Math.cos(a)*.72),y:f(Math.sin(a)*.72)}}
  const c=this.d>.1?CAP:1,f=v=>Math.max(-c,Math.min(c,v));return{...q,x:f(q.x+this.e[0]*this.d),y:f(q.y+this.e[1]*this.d)}}}
const [,,A,B,N='40']=process.argv;let win=0,pa=0,pb=0,out=[0,0];
for(let g=0;g<+N;g++){const s=g%2,w=newWorld({to:11,server:g>>1&1}),d=s?[B,A]:[A,B],p=d.map((x,i)=>new P(i,x,101+g*17+i*5));let n=0;while(w.phase!=='over'&&n++<60*60*20){step(w,p.map(x=>unpack(pack(x.step(w)))));for(const e of w.ev)if(e.k==='point'&&e.why!=='in')out[(e.team^1)^s]++}
 const a=w.score[s],b=w.score[1-s];pa+=a;pb+=b;win+=a>b}
console.log(`CAP ${CAP} ${A} vs ${B}: ชนะ ${win}/${N} แต้ม ${pa}-${pb} เสียเอง ${out}`);

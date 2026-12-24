# แปลงโมเดล VRoid (CC0) เป็นนักแบด: ถอดชุดนักเรียน ตัดเสื้อ กางเกง ถุงเท้าจากรูปร่างจริง รวมภาพทุกชิ้นเป็นแผ่นเดียว
# ใช้: python3 tools/model/bake.py <โฟลเดอร์ที่มี base_male.vrm กับ hairsample_male.vrm>
import sys,os,json,numpy as np
from PIL import Image
here=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,here);from glb import G
src=sys.argv[1];out=os.path.join(here,'../../assets');B=G(src+'/base_male.vrm');H=G(src+'/hairsample_male.vrm')
SKIN,FACE,HAIR,SHIRT,SHORTS,SOCK,SHOE,BAND,WRIST,IRIS,OVER,BROW=range(12)
# ---- กระดูก ----
def nodes(g):
    N=g.j['nodes'];W={};P={}
    def walk(i,p,par):
        t=np.array(N[i].get('translation',[0,0,0]),float)+p;W[i]=t;P[i]=par
        for c in N[i].get('children',[]):walk(c,t,i)
    for r in g.j['scenes'][0]['nodes']:walk(r,np.zeros(3),-1)
    return N,W,P
bones=[];bi={}
def take(g,pre):
    N,W,P=nodes(g);m={}
    for i in sorted(W,key=lambda i:0):pass
    def add(i):
        n=N[i]['name']
        if n in bi:m[i]=bi[n];return bi[n]
        p=P[i];pp=add(p) if p>=0 and (N[p]['name'].startswith('J_') or N[p]['name'].startswith('HairJoint')) else -1
        bi[n]=len(bones);bones.append(dict(n=n,p=pp,w=W[i]));m[i]=bi[n];return bi[n]
    for i in W:
        if N[i]['name'].startswith(pre):add(i)
    return m
mB=take(B,('J_',));mH=take(H,('J_','HairJoint'))
# ---- ภาพรวมแผ่นเดียว ----
A=Image.new('RGBA',(1024,1024));cell={}
def put(k,im,x,y,w,h,grey=False):
    im=im.convert('RGBA').resize((w,h),Image.LANCZOS);a=np.array(im).astype(float)
    if grey: l=a[...,:3].mean(-1);m=a[...,3]>128;lo,hi=np.percentile(l[m],[3,97]);l=np.clip((l-lo)/(hi-lo+1e-6),0,1)*.5+.5;a[...,:3]=l[...,None]*255
    A.paste(Image.fromarray(a.astype('uint8')),(x,y));cell[k]=(x,y,w,h)
bi_=lambda g,i:g.img(i)
put('body',B.img(15),0,0,512,512);put('face',B.img(8),512,0,512,512);put('hair',H.img(20),0,512,256,512,True);put('hback',B.img(21),256,512,256,256,True);put('iris',B.img(5),256,768,256,128);put('hl',B.img(6),256,896,256,128)
put('white',B.img(7),512,512,256,128);put('mouth',B.img(4),768,512,128,128);put('brow',B.img(0),512,640,256,64,False);put('lash',B.img(12),512,704,256,64);put('line',B.img(13),512,768,256,64);put('extra',B.img(14),512,832,256,128)
def uvmap(k,u):
    x,y,w,h=cell[k];u=u.astype(float).copy();u[:,0]=1-np.abs(np.mod(u[:,0],2)-1) if k=='hair' else np.clip(u[:,0],0,1);u[:,1]=np.clip(u[:,1],0,1);return np.stack([(x+.5+u[:,0]*(w-1))/1024,(y+.5+u[:,1]*(h-1))/1024],1)
# ---- อ่านชิ้น ----
def prim(g,mesh,sel,m):
    r=[];skin=None
    for ni,n in enumerate(g.j['nodes']):
        if 'mesh' in n and g.j['meshes'][n['mesh']]['name']==mesh: me=g.j['meshes'][n['mesh']];skin=g.j['skins'][n['skin']]['joints']
    for p in me['primitives']:
        nm=g.j['materials'][p['material']]['name']
        if not sel(nm):continue
        a=p['attributes'];I=g.acc(p['indices']).astype(int);u,inv=np.unique(I,return_inverse=True);J=g.acc(a['JOINTS_0'])[u].astype(int)
        r.append((nm,dict(p=g.acc(a['POSITION'])[u].astype(float),n=g.acc(a['NORMAL'])[u].astype(float),t=g.acc(a['TEXCOORD_0'])[u].astype(float),j=np.array([[m.get(skin[k],bi['J_Bip_C_Hips']) for k in q] for q in J]),w=g.acc(a['WEIGHTS_0'])[u].astype(float),i=inv.reshape(-1,3))))
    return r
def cat(L):
    o={k:np.concatenate([x[k] for x in L]) for k in L[0] if k!='i'};b=0;i=[]
    for x in L:i.append(x['i']+b);b+=len(x['p'])
    o['i']=np.concatenate(i);return o
def full(m):  # น้ำหนักแบบเต็มทุกกระดูก ใช้ตอนตัดสามเหลี่ยม
    W=np.zeros((len(m['p']),len(bones)));np.add.at(W,(np.arange(len(W))[:,None],m['j']),m['w']);return W
def top4(W): j=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,j,1);return j,w/np.maximum(w.sum(1,keepdims=True),1e-9)
# ตัดผิวตามเส้น f=0 เก็บฝั่ง f>0 ขอบจึงเรียบ ไม่เป็นฟันปลา
def clip(m,f):
    A_=[m['p'],m['n'],m['t'],m['W']];V=[list(a) for a in A_];f=list(f);cache={};I=[]
    def cut(a,b):
        k=(min(a,b),max(a,b))
        if k not in cache:
            t=f[a]/(f[a]-f[b])
            for v in V:v.append(v[a]*(1-t)+v[b]*t)
            f.append(0.);cache[k]=len(f)-1
        return cache[k]
    for t in m['i']:
        s=[f[x]>=0 for x in t];k=sum(s)
        if k==3:I.append(t)
        elif k:
            r=next(q for q in range(3) if (s[q] if k==1 else not s[q]));a,b,c=t[r],t[(r+1)%3],t[(r+2)%3];ab,ca=cut(a,b),cut(c,a)
            if k==1:I.append([a,ab,ca])
            else:I+= [[ab,b,c],[ab,c,ca]]
    o=dict(zip('pntW',[np.array(v) for v in V]));I=np.array(I);u,inv=np.unique(I,return_inverse=True);return {**{k:o[k][u] for k in o},'i':inv.reshape(-1,3)}
def weld(p): _,first,inv=np.unique(np.round(p*4000).astype(int),axis=0,return_index=True,return_inverse=True);return first,inv.ravel()
def smooth(p,i,it,lam=.5):
    _,g=weld(p);n=g.max()+1;q=np.zeros((n,3));c=np.bincount(g,minlength=n)[:,None];np.add.at(q,g,p);q/=c;t=g[i];E=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]);E=np.unique(np.sort(E,1),axis=0)
    for _ in range(it):
        s=np.zeros_like(q);k=np.zeros((n,1))
        for a,b in((0,1),(1,0)):np.add.at(s,E[:,a],q[E[:,b]]);np.add.at(k,E[:,a],1)
        q=q*(1-lam)+lam*s/np.maximum(k,1)
    return q[g]
def normals(p,i):
    _,g=weld(p);f=np.cross(p[i[:,1]]-p[i[:,0]],p[i[:,2]]-p[i[:,0]]);n=np.zeros((g.max()+1,3))
    for k in range(3):np.add.at(n,g[i[:,k]],f)
    n=n[g];return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
ramp=lambda v,a,b:np.clip((v-a)/(b-a),0,1)
def cloth(m,f,off,it): c=clip(m,f);p=smooth(c['p'],c['i'],it);n=normals(p,c['i']);c['p']=p+n*off(p)[:,None];c['n']=normals(c['p'],c['i']);return c
parts=[]
def emit(m,part,k):
    if 'W' in m:j,w=top4(m['W'])
    else:j,w=top4(full(m))
    parts.append(dict(p=m['p'],n=m['n'],t=uvmap(k,m['t']),j=j,w=w,i=m['i'],k=np.full(len(m['p']),part)))
body=cat([x for n,x in prim(B,'Body.baked',lambda n:n.endswith('Body_00_SKIN'),mB)]);body['W']=full(body);p=body['p'];ax=lambda p:np.abs(p[:,0]);y=lambda p:p[:,1]
HEM,SLV,LEG,WST,SOC=.93,.305,.655,1.075,.27
def curl(m):
    M={}
    def mat(i):
        if i<0:return np.eye(4)
        if i in M:return M[i]
        b=bones[i];n=b['n'];A=mat(b['p']);R=np.eye(4)
        for f in('Index','Middle','Ring','Little','Thumb'):
            if f in n and '_end' not in n:
                rt='_R_' in n;k=int(n[-1])-1;th=np.radians(([66,78,48] if rt else [24,30,20])[k] if f!='Thumb' else (18 if rt else 8))*(-1 if rt else 1);c,s_=np.cos(th),np.sin(th);Q=np.eye(4);Q[:2,:2]=[[c,-s_],[s_,c]]
                T=np.eye(4);T[:3,3]=b['w'];U=np.eye(4);U[:3,3]=-b['w'];R=T@Q@U
        M[i]=A@R;return M[i]
    A=np.stack([mat(i) for i in range(len(bones))]);X=np.einsum('vb,bij->vij',m['W'],A);m['p']=np.einsum('vij,vj->vi',X[:,:3,:3],m['p'])+X[:,:3,3];n=np.einsum('vij,vj->vi',X[:,:3,:3],m['n']);m['n']=n/np.linalg.norm(n,axis=1,keepdims=True)
curl(body);p=body['p']
fs=lambda p:np.minimum(np.minimum(y(p)-HEM,SLV-ax(p)),1.468+.32*p[:,2]-y(p))
fp=lambda p:np.minimum(np.minimum(y(p)-LEG,WST-y(p)),.4-ax(p))
fk=lambda p:SOC-y(p)
torso=lambda p:1-ramp(ax(p),.13,.17)
shirt=cloth(body,fs(p),lambda q:torso(q)*(.013+.016*ramp(-y(q),-1.25,-HEM))+(1-torso(q))*(.012+.016*ramp(ax(q),.17,SLV)),7)
shorts=cloth(body,fp(p),lambda q:.010+.030*ramp(-y(q),-1.0,-LEG),7)
sock=cloth(body,np.minimum(fk(p),y(p)-.05),lambda q:.004+.004*ramp(y(q),SOC-.03,SOC),1)
wrist=cloth(body,np.minimum(ax(p)-.535,.595-ax(p)),lambda q:np.full(len(q),.007),1);wrist={**wrist}
hidden=np.maximum(np.maximum(fs(p),fp(p)),fk(p))>.022;body['i']=body['i'][~hidden[body['i']].all(1)];u,inv=np.unique(body['i'],return_inverse=True);body={**{k:body[k][u] for k in('p','n','t','W')},'i':inv.reshape(-1,3)}
emit(body,SKIN,'body');emit(shirt,SHIRT,'body');emit(shorts,SHORTS,'body');emit(sock,SOCK,'body');emit(wrist,WRIST,'body')
for n,x in prim(B,'Body.baked',lambda n:'Shoes' in n,mB):
    x['p']=x['p']*[1.04,1.08,1.02];emit(x,SHOE,'body')
for key,k,pt in[('Face_00_SKIN','face',FACE),('EyeWhite','white',OVER),('EyeExtra','extra',OVER),('EyeIris','iris',IRIS),('EyeHighlight','hl',OVER),('Mouth','mouth',OVER),('Eyeline','line',OVER),('Eyelash','lash',OVER),('Brow','brow',BROW)]:
    for n,x in prim(B,'Face.baked',lambda n:key in n,mB):
        # ซ้อนชั้นบนหน้าให้ลอยขึ้นนิดหนึ่ง กันภาพกระพริบ
        x['p'][:,2]-={'EyeIris':.0004,'EyeHighlight':.0012,'Eyelash':.0012,'Eyeline':.0008,'Brow':.0015}.get(key,0);emit(x,pt,k)
for n,x in prim(B,'Body.baked',lambda n:'HairBack' in n,mB):emit(x,HAIR,'hback')
common=len(parts)
hair=cat([x for n,x in prim(H,'Hair001.baked',lambda n:True,mH)]);emit(hair,HAIR,'hair')
# ผมคู่แข่ง: กลับซ้ายขวา ปัดไปข้างหลัง ปลายยาวกว่า
h2={k:v.copy() for k,v in hair.items()};q=h2['p'];q[:,0]*=-1;h2['n'][:,0]*=-1;h2['i']=h2['i'][:,::-1];c=np.array([0,1.665,-.01]);d=q-c;r=np.linalg.norm(d,axis=1);back=ramp(q[:,2],-.03,.09);low=ramp(1.68-q[:,1],0,.12)
q[:]=c+d*(1.05+.05*back)[:,None];q[:,1]-=.075*back*low;q[:,2]+=.05*back*low;front=ramp(-q[:,2],.03,.12)*ramp(q[:,1]*-1,-1.70,-1.60);q[:,0]+=np.sign(q[:,0]+.012)*front*.022;q[:,1]+=front*.012
mir={}
for a,bn in enumerate(bones):
    if bn['n'].startswith('HairJoint'):
        t=bn['w']*[-1,1,1];mir[a]=min((k for k,o in enumerate(bones) if o['n'].startswith('HairJoint') or o['n']=='J_Bip_C_Head'),key=lambda k:np.linalg.norm(bones[k]['w']-t))
h2['j']=np.array([[mir.get(k,k) for k in r_] for r_ in h2['j']]);emit(h2,HAIR,'hair')
# ผ้าคาดหัว (พระเอก)
th=np.linspace(0,2*np.pi,41);rows=[];hb=1.688
for s in(-1,1):rows.append(np.stack([.101*np.sin(th),hb+s*.0135-.10*np.cos(th)*-.16+0*th,-.012-.116*np.cos(th)],1))
bp=np.concatenate(rows);n=len(th);bi2=[[a,a+n,a+1] for a in range(n-1)]+[[a+1,a+n,a+n+1] for a in range(n-1)];bi2=np.array(bi2);bn_=normals(bp,bi2)
if (bn_*(bp-[0,hb,-.012])).sum()<0:bi2=bi2[:,::-1];bn_=-bn_
W=np.zeros((len(bp),len(bones)));W[:,bi['J_Bip_C_Head']]=1;emit(dict(p=bp,n=bn_,t=np.zeros((len(bp),2)),W=W,i=bi2),BAND,'body')
keep=lambda n:not any(k in n for k in('Index','Middle','Ring','Little','Thumb','_end','FaceEye','J_Sec'))
new={};kept=[]
for i,b in enumerate(bones):
    if keep(b['n']):new[i]=len(kept);kept.append(b)
def up(i):
    while i not in new:i=bones[i]['p']
    return new[i]
remap=np.array([up(i) for i in range(len(bones))])
for b in kept:b['p']=-1 if b['p']<0 else int(remap[b['p']])
for q in parts:q['j']=remap[q['j']]
bones=kept
# ---- เขียนไฟล์ ----
grp={'base':parts[:common],'hairA':[parts[common],parts[-1]],'hairB':[parts[common+1]]};info={};blob=b''
def w(a):
    global blob
    blob+=b'\0'*(-len(blob)%4);o=len(blob);blob+=a.tobytes();return o
for k,L in grp.items():
    m=cat([dict(p=q['p'],n=q['n'],t=q['t'],j=q['j'],w=q['w'],k=q['k'],i=q['i']) for q in L]);nv=len(m['p']);wt=np.round(m['w']*255).astype(int);wt[:,0]+=255-wt.sum(1)
    n8=np.zeros((nv,4),'i1');n8[:,:3]=np.round(m['n']/np.maximum(np.linalg.norm(m['n'],axis=1,keepdims=True),1e-9)*127);n8[:,3]=m['k']
    info[k]=dict(v=nv,f=int(m['i'].size),p=w(np.round(m['p']*8000).astype('<i2')),n=w(n8),t=w(np.round(m['t']*65535).astype('<u2')),j=w(m['j'].astype('u1')),w=w(wt.astype('u1')),i=w(m['i'].astype('<u2').ravel()));print(k,nv,m['i'].size//3,'tri')
head=json.dumps(dict(bones=[dict(n=b['n'].replace('J_Bip_','').replace('J_Adj_','') if b['n'].startswith('J_') else 'hair%d'%i,p=b['p'],w=[round(float(x),5) for x in b['w']]) for i,b in enumerate(bones)],parts=info,scale=1/8000),separators=(',',':')).encode();head+=b' '*(-len(head)%4)
import base64;open(out+'/player.js','w').write('// สร้างโดย tools/model/bake.py อย่าแก้มือ\nexport default "'+base64.b64encode(len(head).to_bytes(4,'little')+head+blob).decode()+'";\n');A.save(out+'/player.webp',quality=86,method=6);print('bones',len(bones),[os.path.getsize(out+'/player.'+e)//1024 for e in('js','webp')],'KB')

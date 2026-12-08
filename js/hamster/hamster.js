// 비밀의 문 너머: 만지면 녹는 하얀 햄스터 (hamster.html)
// 둥근 모양과 녹은 모양 두 개를 SDF로 깎아 두고, 쓰다듬은 만큼 둘 사이를 섞어요.
// 쓰다듬기(귀가 방향 따라 눕고 몸이 녹음) · 볼 잡아 늘리기 · 톡 찌르기 · 바깥 드래그로 돌리기
(function () {
const T=window.THREE,host=document.getElementById('stage');if(!T||!host)return;
const R=new T.WebGLRenderer({antialias:true,alpha:true});R.setPixelRatio(Math.min(2,devicePixelRatio||1));
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.outputEncoding=T.sRGBEncoding;R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=0.86;host.appendChild(R.domElement);
const Sc=new T.Scene(),cam=new T.PerspectiveCamera(28,1,0.1,100);
Sc.add(new T.HemisphereLight(0xfff9f6,0xcfb7ae,1.0));
const key=new T.DirectionalLight(0xfff4ea,1.1);key.position.set(2.6,6,3.6);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.radius=8;key.shadow.bias=-0.0008;Object.assign(key.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:1,far:20});Sc.add(key);
const rim=new T.DirectionalLight(0xffe6e2,0.5);rim.position.set(-3,2.5,-3);Sc.add(rim);const fill=new T.DirectionalLight(0xfff0e6,0.28);fill.position.set(-4,1,5);Sc.add(fill);
const C=h=>new T.Color(h).convertSRGBToLinear(),M=(h,r,x)=>new T.MeshStandardMaterial(Object.assign({color:C(h),roughness:r==null?0.9:r,metalness:0},x||{}));
const mesh=(g,m,p)=>{const o=new T.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;p.add(o);return o};
const ground=new T.Mesh(new T.CircleGeometry(4,48),new T.ShadowMaterial({opacity:0.15}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;Sc.add(ground);
const ss=(e0,e1,x)=>{const t=Math.max(0,Math.min(1,(x-e0)/(e1-e0)));return t*t*(3-2*t)},ex=v=>Math.exp(-v),mix=(a,b,t)=>a+(b-a)*t;

/* ---- two SDF sculpts: round loaf and melted puddle ---- */
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*0.25};
function sdE(px,py,pz,cx,cy,cz,rx,ry,rz){const x=(px-cx)/rx,y=(py-cy)/ry,z=(pz-cz)/rz,k0=Math.hypot(x,y,z);if(k0<1e-6)return -Math.min(rx,ry,rz);const k1=Math.hypot(x/rx,y/ry,z/rz);return k0*(k0-1)/k1}
function loaf(x,y,z){
 let d=sdE(x,y,z,0,0.10,-0.14,0.50,0.40,0.56);                        /* round body */
 d=smin(d,sdE(x,y,z,0,-0.16,-0.08,0.54,0.14,0.58),0.16);              /* sitting base */
 d=smin(d,sdE(x,y,z,0,0.17,0.28,0.38,0.34,0.36),0.2);                 /* head */
 d=smin(d,sdE(x,y,z,0,0.05,0.42,0.33,0.2,0.24),0.1);                  /* cheeks */
 d=smin(d,sdE(x,y,z,0,0.08,0.62,0.12,0.1,0.1),0.08);                  /* snout */
 for(const s of [-1,1]){d=smin(d,sdE(x,y,z,s*0.14,-0.26,0.47,0.06,0.035,0.06),0.05);d=smin(d,sdE(x,y,z,s*0.38,-0.24,-0.42,0.09,0.04,0.11),0.04)}
 return d}
function melt(x,y,z){
 let d=sdE(x,y,z,0,0.02,-0.08,0.60,0.25,0.58);
 d=smin(d,sdE(x,y,z,0,-0.09,-0.04,0.78,0.15,0.72),0.22);
 d=smin(d,sdE(x,y,z,0,0.05,0.30,0.40,0.22,0.34),0.18);
 d=smin(d,sdE(x,y,z,0,-0.02,0.50,0.38,0.15,0.21),0.10);
 d=smin(d,sdE(x,y,z,0,0.00,0.66,0.10,0.075,0.08),0.06);
 for(const s of [-1,1]){d=smin(d,sdE(x,y,z,s*0.12,-0.15,0.70,0.055,0.035,0.055),0.035);d=smin(d,sdE(x,y,z,s*0.48,-0.17,-0.42,0.09,0.03,0.11),0.04)}
 return d}
function rayR(f,dx,dy,dz){let lo=0.02,hi=1.7;for(let s=0;s<20;s++){const m=(lo+hi)/2;if(f(dx*m,dy*m,dz*m)>0)hi=m;else lo=m}return (lo+hi)/2}
const geo=new T.SphereGeometry(1,110,80),pa=geo.attributes.position,N=pa.count;
const dir=Float32Array.from(pa.array),rL=new Float32Array(N),rM=new Float32Array(N);let minL=0,minM=0;
for(let i=0;i<N;i++){const dx=dir[i*3],dy=dir[i*3+1],dz=dir[i*3+2];rL[i]=rayR(loaf,dx,dy,dz);rM[i]=rayR(melt,dx,dy,dz);minL=Math.min(minL,dy*rL[i]);minM=Math.min(minM,dy*rM[i])}
/* fur colour, painted on the loaf and carried by each vertex as it melts */
{const fur=C('#F6F3F0'),cream=C('#FFFDFB'),warm=C('#E8DDD6'),pink=C('#F0B7B0'),sh=C('#A8978F'),tmp=new T.Color(),col=new Float32Array(N*3);
 for(let i=0;i<N;i++){const r=rL[i],x=dir[i*3]*r,y=dir[i*3+1]*r,z=dir[i*3+2]*r,ax=Math.abs(x);
  tmp.copy(fur).lerp(cream,ss(0.3,0.6,z)*ss(0.2,0.0,y));
  tmp.lerp(warm,ss(0.2,0.5,y)*ss(0.1,-0.4,z)*0.5);
  const ft=ex((ax-0.13)**2*220+(y+0.26)**2*220+(z-0.49)**2*200)+ex((ax-0.38)**2*120+(y+0.24)**2*160+(z+0.42)**2*80);
  tmp.lerp(pink,Math.min(0.9,ft));
  tmp.lerp(sh,Math.min(0.45,ss(-0.08,-0.26,y)*0.32+ex((ax-0.26)**2*60+(y-0.02)**2*90+(z-0.4)**2*60)*0.12+ss(0,-0.5,z)*0.06));
  col[i*3]=tmp.r;col[i*3+1]=tmp.g;col[i*3+2]=tmp.b}
 geo.setAttribute('color',new T.BufferAttribute(col,3))}
const K=2.1,Q=new T.Group();Sc.add(Q);const B=new T.Group();Q.add(B);const MD=new T.Group();MD.scale.setScalar(K);B.add(MD);
const body=mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:0.95,metalness:0}),MD);

/* surface anchors on each shape */
function sZ(f,x,y){let lo=-0.2,hi=1.3;for(let k=0;k<22;k++){const m=(lo+hi)/2;if(f(x,y,m)>0)hi=m;else lo=m}return (lo+hi)/2}
const gradF=(f,x,y,z)=>{const e=0.004;return new T.Vector3(f(x+e,y,z)-f(x-e,y,z),f(x,y+e,z)-f(x,y-e,z),f(x,y,z+e)-f(x,y,z-e)).normalize()};
const front=(f,x,y)=>{const z=sZ(f,x,y);return{p:new T.Vector3(x,y,z),n:gradF(f,x,y,z)}};
const along=(f,v)=>{v=new T.Vector3(...v).normalize();const r=rayR(f,v.x,v.y,v.z),p=v.multiplyScalar(r);return{p,n:gradF(f,p.x,p.y,p.z)}};
const Z1=new T.Vector3(0,0,1),V=(x,y,z)=>new T.Vector3(x,y,z);
const tube=(mat,pts,r,p)=>{const c=new T.CatmullRomCurve3(pts);const m=mesh(new T.TubeGeometry(c,20,r,8,false),mat,p);[pts[0],pts[pts.length-1]].forEach(q=>{const cap=new T.Mesh(new T.SphereGeometry(r,8,6),mat);cap.position.copy(q);m.add(cap)});return m};
const ATT=[];
function feat(g,a,b,off,k){MD.add(g);ATT.push({g,a,b,off:off||0,k:k==null?1:k});return g}
const eyeM=M('#120d0c',0.08,{metalness:0.15}),lidM=M('#3a2a25',0.4),noseM=M('#E8959A',0.35),whM=M('#e2dbd6',0.6),white=new T.MeshBasicMaterial({color:0xffffff}),earO=M('#F2E9E5',0.9),earI=M('#EDA9AA',0.7);
/* hamster eyes: glossy round black beads that close into happy arcs as it melts */
/* 2D moe face: big glossy jelly-bean eyes drawn flat and stuck onto the clay head */
const cvT=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.lineCap='round';x.lineJoin='round';draw(x,w,h);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=4;return t};
const flat=t=>new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,toneMapped:false});
const INK='#2b1b17';
function star(x,cx,cy,r){x.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,rr=i%2?r*0.28:r;x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}x.closePath();x.fill()}
const openEye=s=>cvT(256,256,(x)=>{const g=x.createLinearGradient(0,40,0,220);g.addColorStop(0,'#1c110e');g.addColorStop(0.65,'#3b241d');g.addColorStop(1,'#7a4a3a');
 x.fillStyle=g;x.beginPath();x.ellipse(128,132,74,96,0,0,7);x.fill();
 x.fillStyle='#fff';x.beginPath();x.ellipse(128+s*22,92,28,34,s*-0.4,0,7);x.fill();x.beginPath();x.arc(128-s*28,178,13,0,7);x.fill();x.globalAlpha=0.9;star(x,128+s*44,150,14)});
const shutEye=()=>cvT(256,256,(x)=>{x.strokeStyle=INK;x.lineWidth=22;x.beginPath();x.moveTo(62,118);x.quadraticCurveTo(128,196,194,118);x.stroke()});
const mouthT=cvT(256,128,(x)=>{x.strokeStyle=INK;x.lineWidth=12;x.beginPath();x.moveTo(64,40);x.quadraticCurveTo(72,86,128,52);x.quadraticCurveTo(184,86,192,40);x.stroke()});
const blushT=cvT(128,96,(x,w,h)=>{const g=x.createRadialGradient(64,48,0,64,48,50);g.addColorStop(0,'rgba(245,125,140,.95)');g.addColorStop(1,'rgba(245,125,140,0)');x.fillStyle=g;x.fillRect(0,0,w,h);
 x.strokeStyle='rgba(255,255,255,.9)';x.lineWidth=6;[-26,0,26].forEach(o=>{x.beginPath();x.moveTo(64+o-8,60);x.lineTo(64+o+8,36);x.stroke()})});
const eyeSize=0.24,eyeY=0.235,eyeX=0.17;
const eyes=[-1,1].map(s=>{const g=new T.Group(),open=new T.Group(),shut=new T.Group();g.add(open,shut);
 open.add(new T.Mesh(new T.PlaneGeometry(eyeSize,eyeSize),flat(openEye(s))));shut.add(new T.Mesh(new T.PlaneGeometry(eyeSize,eyeSize),flat(shutEye())));
 feat(g,front(loaf,s*eyeX,eyeY),front(melt,s*0.17,0.12),0.014,0.35);return{open,shut}});
{const g=new T.Group();const n=mesh(new T.SphereGeometry(0.022,16,12),noseM,g);n.scale.set(1.3,0.8,0.7);n.position.z=0.008;
 const hl=new T.Mesh(new T.SphereGeometry(0.006,8,6),white);hl.position.set(-0.008,0.007,0.022);g.add(hl);feat(g,front(loaf,0,0.11),front(melt,0,0.04),0)}
{const g=new T.Group();g.add(new T.Mesh(new T.PlaneGeometry(0.15,0.075),flat(mouthT)));feat(g,front(loaf,0,0.06),front(melt,0,-0.005),0.01)}
[-1,1].forEach(s=>{const g=new T.Group();[0,1].forEach(i=>tube(whM,[V(0,0,0.004),V(s*0.1,0.012-i*0.024,0.03),V(s*0.2,-i*0.05,0.04)],0.0035,g));
 feat(g,front(loaf,s*0.14,0.08),front(melt,s*0.13,0.01),0)});
const bm=flat(blushT);bm.opacity=0.6;
const blush=[-1,1].map(s=>{const g=new T.Group(),m=new T.Mesh(new T.PlaneGeometry(0.2,0.14),bm);g.add(m);feat(g,front(loaf,s*0.28,0.12),front(melt,s*0.27,0.06),0.012);return m});
/* ears: separate little cups that fold with the stroke */
const earG=[-1,1].map(s=>{const g=new T.Group(),inner=new T.Group();g.add(inner);
 const o=mesh(new T.SphereGeometry(1,24,16),earO,inner);o.scale.set(0.085,0.08,0.035);o.position.y=0.06;
 const p=mesh(new T.SphereGeometry(1,20,14),earI,inner);p.scale.set(0.056,0.054,0.018);p.position.set(0,0.064,0.02);
 MD.add(g);return{g,inner,s,a:along(loaf,[s*0.32,0.62,0.18]),b:along(melt,[s*0.38,0.36,0.3])}});

/* ---- deformation ---- */
const ear={x:0,z:0,vx:0,vz:0,tx:0,tz:0},dents=[],press={p:new T.Vector3(),n:new T.Vector3(0,1,0),a:0};
const ck={on:false,G:new T.Vector3(),D:new T.Vector3(),V:new T.Vector3(),T:new T.Vector3()};
let mlt=0,mltT=0,lastM=-1;const _d=new T.Vector3(),_p=new T.Vector3(),_n=new T.Vector3();
function disp(x,y,z,o,k){o.set(0,0,0);
 for(const d of dents){const f=Math.exp(-((x-d.c.x)**2+(y-d.c.y)**2+(z-d.c.z)**2)/0.012)*d.a;o.addScaledVector(d.n,-f)}
 if(press.a>1e-4){const f=Math.exp(-((x-press.p.x)**2+(y-press.p.y)**2+(z-press.p.z)**2)/0.02)*press.a;o.addScaledVector(press.n,-f)}
 if(ck.D.lengthSq()>1e-8){const f=Math.exp(-((x-ck.G.x)**2+(y-ck.G.y)**2+(z-ck.G.z)**2)/0.045);o.addScaledVector(ck.D,f*(k==null?1:k))}
 return o}
let dirty=true;
function deform(){const m=ss(0,1,mlt),busy=dents.length||press.a>1e-4||ck.D.lengthSq()>1e-8||Math.abs(m-lastM)>1e-5;
 if(!busy&&!dirty)return;dirty=busy;lastM=m;const A=pa.array;
 for(let i=0;i<N;i++){const r=rL[i]+(rM[i]-rL[i])*m,x=dir[i*3]*r,y=dir[i*3+1]*r,z=dir[i*3+2]*r;disp(x,y,z,_d);A[i*3]=x+_d.x;A[i*3+1]=y+_d.y;A[i*3+2]=z+_d.z}
 pa.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();geo.boundingSphere.radius*=1.3;
 MD.position.y=-mix(minL,minM,m)*K;
 for(const t of ATT){_p.lerpVectors(t.a.p,t.b.p,m);_n.lerpVectors(t.a.n,t.b.n,m).normalize();disp(_p.x,_p.y,_p.z,_d,t.k);
  t.g.position.copy(_p).addScaledVector(_n,t.off).add(_d);t.g.quaternion.setFromUnitVectors(Z1,_n)}
 for(const e of earG){_p.lerpVectors(e.a.p,e.b.p,m);_n.lerpVectors(e.a.n,e.b.n,m).normalize();disp(_p.x,_p.y,_p.z,_d);e.g.position.copy(_p).addScaledVector(_n,-0.02).add(_d)}}

/* hearts while petting */
const heartTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle='#f27d93';x.beginPath();x.moveTo(32,54);x.bezierCurveTo(4,34,8,10,24,12);x.bezierCurveTo(30,13,32,18,32,20);x.bezierCurveTo(32,18,34,13,40,12);x.bezierCurveTo(56,10,60,34,32,54);x.fill();const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t})();
const hearts=[];
function heart(){const sp=new T.Sprite(new T.SpriteMaterial({map:heartTex,transparent:true,depthWrite:false}));sp.scale.setScalar(0.28);sp.position.set((Math.random()-0.5)*1.4,mix(2,1.2,mlt),(Math.random()-0.2)*0.8);Q.add(sp);hearts.push({sp,t:0,dx:(Math.random()-0.5)*0.3})}

function size(){const w=host.clientWidth,h=host.clientHeight;R.setSize(w,h,false);cam.aspect=w/h;const d=Math.max(8.4,7.8/(w/h));cam.position.set(0,d*0.55,d*0.84);cam.lookAt(0,0.5,0);cam.updateProjectionMatrix()}
new ResizeObserver(size).observe(host);size();

/* ---- input ---- */
const ray=new T.Raycaster(),ndc=new T.Vector2(),plane=new T.Plane(),tmp=new T.Vector3();
const toNdc=e=>{const r=host.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,cam)};
function pick(e){toNdc(e);const h=ray.intersectObject(body)[0];return h?MD.worldToLocal(h.point.clone()):null}
const normAt=l=>l.clone().sub(V(0,-0.1,0)).normalize();
const isCheek=l=>{const m=ss(0,1,mlt);return Math.abs(l.x)>0.1&&Math.abs(l.x)<0.55&&l.y<mix(0.16,0.1,m)&&l.z>mix(0.26,0.24,m)};
let mode=null,lx=0,sx=0,sy=0,startL=null,lastL=null,rotY=-0.4,vel=0,petting=0,petAcc=0,blushLv=0,puff=0,idle=0;const pokes=[];
host.addEventListener('pointerdown',e=>{host.setPointerCapture(e.pointerId);sx=lx=e.clientX;sy=e.clientY;vel=0;idle=0;const l=pick(e);
 if(!l){mode='rot';host.style.cursor='grabbing';return}
 if(isCheek(l)){mode='cheek';ck.on=true;ck.G.copy(l);ck.D.set(0,0,0);ck.V.set(0,0,0);ck.T.set(0,0,0);
  plane.setFromNormalAndCoplanarPoint(cam.getWorldDirection(tmp).negate(),MD.localToWorld(l.clone()));host.style.cursor='grabbing';return}
 mode='pending';startL=lastL=l});
host.addEventListener('pointermove',e=>{
 if(!mode){if(e.pointerType==='mouse'){const l=pick(e);host.style.cursor=!l?'grab':isCheek(l)?'grab':'pointer'}return}
 idle=0;
 if(mode==='rot'){const dx=e.clientX-lx;lx=e.clientX;vel=dx*0.012;rotY+=vel;return}
 if(mode==='cheek'){toNdc(e);if(ray.ray.intersectPlane(plane,tmp)){const l=MD.worldToLocal(tmp.clone()).sub(ck.G);const len=l.length(),mx=0.6;if(len>mx)l.multiplyScalar((mx+(len-mx)*0.15)/len);ck.T.copy(l)}return}
 if(mode==='pending'&&Math.hypot(e.clientX-sx,e.clientY-sy)>6)mode='pet';
 if(mode==='pet'){const l=pick(e);if(!l){lastL=null;return}
  if(lastL){const v=l.clone().sub(lastL),len=v.length();if(len<0.3){
    ear.tx=Math.max(-1.15,Math.min(0.6,ear.tx+v.z*7));ear.tz=Math.max(-0.8,Math.min(0.8,ear.tz-v.x*7));
    mltT=Math.min(1,mltT+len*0.11);petAcc+=len;if(petAcc>0.45){petAcc=0;heart()}}}
  lastL=l;press.p.copy(l);press.n.copy(normAt(l));petting=1}});
const end=()=>{if(mode==='pending'&&startL){dents.push({c:startL.clone(),n:normAt(startL),a:0,t:0});
  const now=performance.now();pokes.push(now);while(pokes.length&&now-pokes[0]>1300)pokes.shift();if(pokes.length>=4){puff=1;pokes.length=0;mltT=Math.max(0,mltT-0.35)}}
 if(mode==='cheek')ck.on=false;mode=null;petting=0;lastL=null;host.style.cursor=''};
host.addEventListener('pointerup',end);host.addEventListener('pointercancel',end);
document.getElementById('reset').addEventListener('click',()=>{mltT=0;puff=0.6});

/* ---- loop ---- */
const still=matchMedia('(prefers-reduced-motion: reduce)').matches,mbar=document.getElementById('mbar'),mtxt=document.getElementById('mtxt');
let twitch=2,blink=3,shown=-1;const clock=new T.Clock();
function step(){requestAnimationFrame(step);const dt=Math.min(clock.getDelta(),0.05),t=clock.elapsedTime;
 if(mode!=='rot'){vel*=0.94;rotY+=vel+(still||mode?0:Math.sin(t*0.4)*0.0012)}Q.rotation.y=rotY;
 idle+=dt;if(idle>5&&!mode)mltT=Math.max(0,mltT-dt*0.015);
 mlt+=(mltT-mlt)*Math.min(1,dt*2.2);
 const pct=Math.round(mltT*100);if(pct!==shown){shown=pct;mbar.style.width=pct+'%';mtxt.textContent=pct+'%'}
 const m=ss(0,1,mlt);
 const dk=Math.exp(-(petting?0.9:3)*dt);ear.tx*=dk;ear.tz*=dk;
 twitch-=dt;if(twitch<0&&!still){twitch=2.5+Math.random()*4;ear.vx+=(Math.random()-0.6)*5*(1-m*0.6);ear.vz+=(Math.random()-0.5)*3}
 ear.vx+=((ear.tx-ear.x)*110-ear.vx*8)*dt;ear.vz+=((ear.tz-ear.z)*110-ear.vz*8)*dt;ear.x+=ear.vx*dt;ear.z+=ear.vz*dt;
 for(const e of earG){const ax=ear.x-m*0.75,b=-e.s*(0.28+m*0.25+Math.max(0,-ax)*0.3)+ear.z;e.inner.rotation.set(ax-0.15,-e.s*0.35,b)}
 for(let i=dents.length-1;i>=0;i--){const d=dents[i];d.t+=dt;d.a=0.075*Math.exp(-5*d.t)*Math.cos(17*d.t);if(d.t>1.3)dents.splice(i,1)}
 press.a+=((petting?0.03:0)-press.a)*Math.min(1,dt*12);
 if(ck.on){const p=ck.D.clone();ck.D.lerp(ck.T,Math.min(1,dt*18));ck.V.copy(ck.D).sub(p).divideScalar(Math.max(dt,1e-3))}
 else{ck.V.addScaledVector(ck.D,-140*dt).multiplyScalar(Math.exp(-6.5*dt));ck.D.addScaledVector(ck.V,dt);if(ck.D.lengthSq()<1e-8&&ck.V.lengthSq()<1e-6)ck.D.set(0,0,0)}
 deform();
 blink-=dt;if(blink<0)blink=2.5+Math.random()*3;const bl=blink<0.14?Math.abs(blink-0.07)/0.07:1;
 const shut=ss(0.55,0.8,m);eyes.forEach(e=>{const sy=Math.max(0.04,(1-shut)*bl);e.open.scale.set(1,sy,1);e.open.visible=sy>0.06;e.shut.visible=shut>0.5||bl<0.3});
 blushLv+=((petting||ck.on?1:0)-blushLv)*Math.min(1,dt*(petting?1.5:0.8));bm.opacity=Math.min(1,0.55+0.2*m+0.3*blushLv);blush.forEach(b=>b.scale.setScalar(1+blushLv*0.25));
 puff=Math.max(0,puff-dt*0.8);const pf=puff>0?Math.sin(Math.min(1,puff)*Math.PI*0.5):0;
 const b=still?0:Math.sin(t*1.8)*0.025;
 B.scale.set(1+b*0.4+pf*0.07,1-b*0.6+pf*0.25,1+b*0.4+pf*0.07);
 for(let i=hearts.length-1;i>=0;i--){const h=hearts[i];h.t+=dt;h.sp.position.y+=dt*0.7;h.sp.position.x+=h.dx*dt;h.sp.material.opacity=1-h.t/1.4;h.sp.scale.setScalar(0.28*(1+Math.min(h.t*4,1)*0.2));if(h.t>1.4){Q.remove(h.sp);h.sp.material.dispose();hearts.splice(i,1)}}
 R.render(Sc,cam)}
step();
})();

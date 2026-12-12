// Shared Three.js walkie-talkie skin. Interaction and captions stay in the DOM.
import { warmGl } from './runtime.js?v=gl12';

const W = 248, H = 396;
const target = [0, 2.68, .02];
let unit;
let blocked = false;
const mounted = new Set();

function build(T) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(31, W / H, .1, 100);
  const radio = new T.Group();
  scene.add(radio);
let seed=83475;
const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
function material(color,roughness=.7,metalness=0,extra={}){
 return new T.MeshStandardMaterial({color,roughness,metalness,...extra});
}
const shell=material('#3c423a',.66), grip=material('#252923',.85), edge=material('#535849',.74),
 dark=material('#151916',.91), seam=material('#20231e',.76), gunmetal=material('#606359',.44,.48),
 lcdBezel=material('#121a13',.54), rubber=material('#33362c',.89),
 screw=material('#4b4d40',.48,.74), key=material('#41473c',.71),
 inset=material('#1d221f',.75), ink=new T.MeshBasicMaterial({color:'#cecdb5'});

function round(w,h,r){
 const s=new T.Shape(),x=-w/2,y=-h/2;
 s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);
 s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
 s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);
 s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;
}
function block(w,h,d,r,mat,x=0,y=0,z=0,b=.04,p=radio) {
 const geo=new T.ExtrudeGeometry(round(w,h,r),{depth:d,curveSegments:14,bevelEnabled:b>0,bevelSegments:5,bevelThickness:b,bevelSize:b});
 geo.translate(0,0,-d/2);
 const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);p.add(mesh);return mesh;
}
function cyl(rt,rb,h,mat,x,y,z,p=radio,n=36){
 const m=new T.Mesh(new T.CylinderGeometry(rt,rb,h,n),mat);m.position.set(x,y,z);p.add(m);return m;
}
function plane(w,h,mat,x,y,z,p=radio){
 const m=new T.Mesh(new T.PlaneGeometry(w,h),mat);m.position.set(x,y,z);p.add(m);return m;
}
function canvas(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
 const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;return tx;
}
function decal(w,h,x,y,z,fn,p=radio,opacity=1){
 return plane(w,h,new T.MeshBasicMaterial({map:canvas(512,Math.round(512*h/w),fn),transparent:true,opacity,depthWrite:false,toneMapped:false}),x,y,z,p);
}
function textLabel(w,h,x,y,z,line,{align='left',color='#bdbfaa',size=31,tracking=5}={}){
 return decal(w,h,x,y,z,(ctx,W,H)=>{
  ctx.font='600 '+size+'px monospace';ctx.textBaseline='middle';ctx.fillStyle=color;
  const tw=[...line].reduce((a,c)=>a+ctx.measureText(c).width+tracking,0);
  let xx=align==='center'?(W-tw)/2+tracking/2:align==='right'?W-tw-4:4;
  for(const c of line){ctx.fillText(c,xx,H/2);xx+=ctx.measureText(c).width+tracking;}
  ctx.globalCompositeOperation='destination-out';
  for(let i=0;i<115;i++){ctx.globalAlpha=.12+rand()*.5;ctx.fillRect(rand()*W,rand()*H,1+rand()*2,1+rand());}
 });
}
function scuff(w,h,x,y,z,opacity=.6){
 return decal(w,h,x,y,z,(ctx,W,H)=>{
  for(let i=0;i<14500;i++){
   const xx=rand()*W,yy=rand()*H;
   const pick=rand()>.46;
   ctx.fillStyle=pick?'#d5cfaa':'#171c15';
   ctx.globalAlpha=rand()*(pick?.14:.21);
   ctx.fillRect(xx,yy,.45+rand()*1.65,.45+rand()*1.65);
  }
  for(let i=0;i<25;i++){const xx=rand()*W,yy=rand()*H;ctx.strokeStyle=i%3?'#9d9f86':'#242820';ctx.globalAlpha=.08+rand()*.16;ctx.lineWidth=.7+rand();ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx+2+rand()*19,yy-6+rand()*11);ctx.stroke();}
 },radio,opacity);
}

const by=1.95;
block(1.94,3.79,.70,.215,grip,0,by,-.025,.115);
block(1.96,3.76,.095,.205,seam,0,by,.34,.07);
block(1.83,3.67,.20,.21,shell,0,by,.408,.072);
block(1.69,.37,.15,.095,grip,0,.31,.40,.058);
block(1.76,.27,.10,.08,edge,0,3.59,.41,.041);
scuff(1.81,3.58,0,by,.582,.72);
scuff(1.63,.22,0,.325,.535,.9);

// Rear shell seam and deep side grip channels. The PTT pad is a physical inset, not a texture.
for(const sign of [-1,1]){
 const back=block(.46,3.04,.05,.12,seam,sign*1.036,1.89,-.06,.035);back.rotation.y=sign*Math.PI/2;
 const rail=block(.40,2.94,.055,.11,shell,sign*1.078,1.89,-.06,.026);rail.rotation.y=sign*Math.PI/2;
 for(let i=0;i<7;i++){const slot=block(.27,.033,.033,.012,dark,sign*1.111,.70+i*.083,-.057,.009);slot.rotation.y=sign*Math.PI/2;}
 const port=block(.24,.35,.07,.04,grip,sign*1.105,2.67,-.06,.018);port.rotation.y=sign*Math.PI/2;
}
const ptt=block(.30,.76,.11,.075,rubber,1.11,2.58,-.075,.026);ptt.rotation.y=Math.PI/2;
for(let i=0;i<5;i++){const r=block(.20,.022,.026,.010,edge,1.184,2.44+i*.075,-.075,.005);r.rotation.y=Math.PI/2;}

// Ribbed antenna and volume cap.
const ant=new T.Group();ant.position.set(-.68,3.83,-.08);ant.rotation.z=.061;radio.add(ant);
cyl(.174,.197,.21,grip,0,.13,0,ant);
cyl(.154,.178,.26,rubber,0,.30,0,ant);
for(let i=0;i<5;i++)cyl(.176-i*.005,.178-i*.005,.026,seam,0,.191+i*.048,0,ant);
cyl(.077,.127,1.16,grip,0,.93,0,ant,32);
const tip=new T.Mesh(new T.SphereGeometry(.078,32,16),grip);tip.position.set(0,1.51,0);tip.scale.y=1.34;ant.add(tip);
cyl(.157,.172,.11,dark,.62,3.93,-.045);
cyl(.14,.147,.19,rubber,.62,4.035,-.045);
for(let i=0;i<22;i++){const a=i/22*Math.PI*2;const tooth=new T.Mesh(new T.BoxGeometry(.017,.17,.035),edge);tooth.position.set(.62+Math.cos(a)*.145,4.035,-.045+Math.sin(a)*.145);tooth.rotation.y=-a;radio.add(tooth);}
const vol=new T.Mesh(new T.BoxGeometry(.034,.006,.086),ink);vol.position.set(.62,4.136,-.060);radio.add(vol);

// Small plated markings; large high-contrast channel behind the glass.
textLabel(1.57,.15,0,3.59,.587,'FIELD TRANSCEIVER',{size:31,tracking:4});
textLabel(.62,.12,-.42,3.36,.587,'16 CHANNEL',{align:'left',size:40,tracking:5,color:'#8f9683'});
block(1.66,.77,.076,.14,lcdBezel,0,2.91,.579,.035);
block(1.49,.62,.045,.105,seam,0,2.91,.647,.018);
block(1.43,.55,.036,.09,material('#6e7758',.72),0,2.91,.680,.018);
const screen=new T.Group();screen.position.set(0,2.91,.719);radio.add(screen);
const lcd=document.createElement('canvas');lcd.width=640;lcd.height=240;
const displayTex=new T.CanvasTexture(lcd);displayTex.colorSpace=T.SRGBColorSpace;
plane(1.395,.528,new T.MeshBasicMaterial({map:displayTex,toneMapped:false}),0,0,0,screen);
function drawLCD(ch,received){
 const c=lcd.getContext('2d'),W=lcd.width,H=lcd.height;
 const grad=c.createLinearGradient(0,0,W,H);grad.addColorStop(0,'#aeb493');grad.addColorStop(.51,'#c6cb9e');grad.addColorStop(1,'#959e77');
 c.fillStyle=grad;c.fillRect(0,0,W,H);
 c.strokeStyle='#7d8869';c.lineWidth=11;c.strokeRect(4,4,W-8,H-8);
 const shade=c.createLinearGradient(0,0,0,45);shade.addColorStop(0,'#2939237a');shade.addColorStop(1,'#29392300');c.fillStyle=shade;c.fillRect(0,0,W,45);
 c.textBaseline='top';c.fillStyle='#2b3623';c.font='bold 39px monospace';c.fillText('CH',40,75);
 // Segment ghosts and glyphs are drawn as individual bars, simulating a reflective TN display.
 const segments=[
 [12,0,52,9],[60,8,10,44],[60,64,10,44],[12,107,52,9],[3,64,10,44],[3,8,10,44],[12,53,52,9],
 ];
 const map=[[0,1,2,3,4,5],[1,2],[0,1,6,4,3],[0,1,6,2,3],[5,6,1,2],[0,5,6,2,3],[0,5,6,4,2,3],[0,1,2],[0,1,2,3,4,5,6],[0,1,2,3,5,6]];
 [...String(ch).padStart(2,'0')].forEach((digit,i)=>{
  c.save();c.translate(147+i*99,51);c.scale(1.05,1.15);
  for(let si=0;si<segments.length;si++){const [x,y,w,h]=segments[si];c.fillStyle=map[digit].includes(si)?'#273323':'#52634a20';c.beginPath();c.roundRect(x,y,w,h,2);c.fill();}
  c.restore();
 });
 c.fillStyle='#435237';c.font='bold 25px monospace';c.fillText('RX',499,68);
 for(let i=0;i<4;i++){c.fillStyle=received?'#354832':'#7d8b6b';const height=6+i*9;c.fillRect(493+i*20,164-height,10,height);}
 c.fillStyle='#d8deb032';for(let i=1;i<120;i+=3)c.fillRect(15,i*2,610,1);
 c.strokeStyle='#f5efc645';c.lineWidth=1.4;for(let i=0;i<6;i++){c.beginPath();c.moveTo(60+i*79,22+i*7);c.lineTo(75+i*79,16+i*7);c.stroke();}
 displayTex.needsUpdate=true;
}
const lensMat=new T.MeshStandardMaterial({color:'#56803a',emissive:'#4f7521',emissiveIntensity:.55,roughness:.37});
const ledGroup=new T.Group();ledGroup.position.set(.73,3.35,.589);radio.add(ledGroup);
cyl(.061,.061,.026,seam,0,0,0,ledGroup).rotation.x=Math.PI/2;
const lens=new T.Mesh(new T.SphereGeometry(.045,20,10),lensMat);lens.scale.z=.36;lens.position.z=.026;ledGroup.add(lens);

// Separate recessed speaker slots, worn ribs, four small screws.
block(1.62,1.62,.095,.15,inset,0,1.61,.572,.042);
block(1.46,1.44,.038,.10,seam,0,1.61,.647,.020);
for(let i=0;i<11;i++){
 const yy=2.24-i*.121;
 const w=1.28-((i===0||i===10)?.065:0);
 block(w,.072,.031,.035,dark,0,yy,.677,.010);
 const bar=block(w+.019,.029,.030,.014,edge,0,yy+.052,.695,.008);
 if(i%3===1){const wear=block(.14+rand()*.21,.006,.004,.003,gunmetal,-.44+rand()*.72,yy+.064,.718,.002);wear.rotation.z=(rand()-.5)*.014;}
}
for(const [x,y]of [[-.84,3.43],[.84,3.43],[-.82,.55],[.82,.55]]){
 const screwSeat=cyl(.055,.054,.027,dark,x,y,.567);screwSeat.rotation.x=Math.PI/2;
 const top=cyl(.041,.041,.016,screw,x,y,.588);top.rotation.x=Math.PI/2;
 const g=new T.Group();g.position.set(x,y,.600);g.rotation.z=rand()*2;radio.add(g);block(.052,.009,.002,.003,dark,0,0,0,.001,g);
}

// Round, physical thumbwheel with grippable perimeter and a painted notch.
block(1.75,.54,.09,.13,grip,0,.616,.460,.052);
const dial=new T.Group();dial.position.set(0,.613,.584);radio.add(dial);
function disk(r,d,mat,z,p=dial){const m=cyl(r,r,d,mat,0,0,z,p,48);m.rotation.x=Math.PI/2;return m;}
disk(.318,.106,dark,.02);
const wheel=new T.Group();wheel.position.z=.082;dial.add(wheel);
disk(.27,.13,grip,.02,wheel);disk(.207,.024,edge,.094,wheel);disk(.183,.024,key,.102,wheel);
for(let i=0;i<38;i++){
 const a=i/38*2*Math.PI;
 const ridge=new T.Mesh(new T.BoxGeometry(.029,.038,.093),i%7===0?gunmetal:edge);
 ridge.position.set(Math.cos(a)*.263,Math.sin(a)*.263,.048);ridge.rotation.z=a-Math.PI/2;wheel.add(ridge);
}
block(.025,.086,.003,.012,ink,0,.117,.119,.004,wheel);
for(const idx of [-1,1]){
 block(.30,.267,.08,.063,dark,idx*.565,.61,.542,.020);
 block(.239,.208,.08,.052,key,idx*.565,.61,.579,.023);
 block(.080,.014,.003,.005,ink,idx*.565,.61,.644,.003);
 if(idx>0)block(.014,.080,.003,.005,ink,idx*.565,.61,.644,.003);
}
for(let i=0;i<9;i++){
 const ang=(-128+i*32)*Math.PI/180;
 const mark=block(.009,i%2?.028:.038,.003,.003,gunmetal,Math.cos(ang)*.36,.613+Math.sin(ang)*.36,.578,.001);
 mark.rotation.z=ang-Math.PI/2;
}
const cameraShadow=canvas(256,256,(c,W,H)=>{
 const g=c.createRadialGradient(W/2,H/2,8,W/2,H/2,127);g.addColorStop(0,'rgba(40,35,26,0.26)');g.addColorStop(.37,'rgba(40,35,26,0.18)');g.addColorStop(.69,'rgba(40,35,26,0.065)');g.addColorStop(1,'rgba(40,35,26,0)');c.fillStyle=g;c.fillRect(0,0,W,H);
});
const soft=new T.Mesh(new T.PlaneGeometry(5.2,3.0),new T.MeshBasicMaterial({map:cameraShadow,transparent:true,depthWrite:false,toneMapped:false}));soft.rotation.x=-Math.PI/2;soft.position.set(.42,-.071,-.30);scene.add(soft);
const contact=new T.Mesh(new T.PlaneGeometry(2.9,1.43),new T.MeshBasicMaterial({map:cameraShadow,transparent:true,depthWrite:false,toneMapped:false,opacity:.92}));contact.rotation.x=-Math.PI/2;contact.position.set(-.02,-.067,.005);scene.add(contact);
scene.add(new T.HemisphereLight('#fff3df','#b6bba9',2.1));
function light(color,power,x,y,z){const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l);}
light('#fff3dd',3.12,-4.9,8.4,5.1);light('#e0edff',1.0,4.4,4.0,4.8);light('#fff3e0',2.3,2.8,5.3,-6.5);

  const renderer = new T.WebGLRenderer({ antialias:true, alpha:true, preserveDrawingBuffer:true, powerPreference:'low-power' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
  renderer.setSize(Math.round(W * ratio), Math.round(H * ratio), false);
  const yaw = .312, distance = 11.7;
  camera.position.set(Math.sin(yaw) * distance, 4.32, Math.cos(yaw) * distance);
  camera.lookAt(...target);
  camera.updateMatrixWorld();
  const project = (x, y, z) => {
    const v = new T.Vector3(x,y,z).project(camera);
    return [(v.x + 1) * 50, (1 - v.y) * 50];
  };
  const controls = {
    prev: project(-.565,.61,.65), dial: project(0,.613,.78), next: project(.565,.61,.65),
  };
  renderer.domElement.addEventListener('webglcontextlost', () => {
    blocked = true;
    for (const restore of [...mounted]) restore();
    renderer.dispose();
    unit = null;
  });
  let lcdKey = '';
  return {
    controls,
    width: renderer.domElement.width,
    height: renderer.domElement.height,
    render(channel, locked, rotation) {
      const key = channel + ':' + locked;
      if (key !== lcdKey) {
        drawLCD(channel, locked);
        lensMat.color.set(locked ? '#6d9552' : '#414737');
        lensMat.emissiveIntensity = locked ? .52 : 0;
        lcdKey = key;
      }
      wheel.rotation.z = -rotation * Math.PI / 180;
      renderer.render(scene, camera);
      return renderer.domElement;
    },
  };
}

/** One WebGL context; a cached 2D copy is only redrawn on actual input. */
export function walkieSkin(body, box, viewState) {
  let cancelled = false, graphics = null, canvas = null, draw = null, raf = 0;
  let previous = '';
  const revert = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    mounted.delete(revert);
    canvas?.remove();
    body.classList.remove('walkie-body-3d');
    box.classList.remove('walkie-in-3d');
    graphics = draw = canvas = null;
  };
  const paint = () => {
    if (!graphics || raf || cancelled) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (cancelled || !body.isConnected || !graphics) return;
      const { channel, locked, angle } = viewState();
      const key = channel + ':' + locked + ':' + angle.toFixed(1);
      if (key === previous) return;
      try {
        draw.clearRect(0, 0, canvas.width, canvas.height);
        draw.drawImage(graphics.render(channel, locked, angle), 0, 0);
        previous = key;
      } catch { revert(); }
    });
  };
  if (!blocked) {
    Promise.resolve(warmGl()).then(T => {
      if (!T || blocked || cancelled || !body.isConnected) return;
      try {
        graphics = unit ??= build(T);
        canvas = document.createElement('canvas');
        canvas.className = 'walkie-3d-frame';
        canvas.setAttribute('aria-hidden','true');
        canvas.width = graphics.width;
        canvas.height = graphics.height;
        draw = canvas.getContext('2d');
        if (!draw) return revert();
        const { channel, locked, angle } = viewState();
        draw.drawImage(graphics.render(channel, locked, angle), 0, 0);
        previous = channel + ':' + locked + ':' + angle.toFixed(1);
        for (const [name, [x, y]] of Object.entries(graphics.controls)) {
          body.style.setProperty('--walkie-' + name + '-x', x.toFixed(3) + '%');
          body.style.setProperty('--walkie-' + name + '-y', y.toFixed(3) + '%');
        }
        body.prepend(canvas);
        body.classList.add('walkie-body-3d');
        box.classList.add('walkie-in-3d');
        mounted.add(revert);
      } catch { revert(); }
    }).catch(revert);
  }
  return { paint, dispose() { cancelled = true; revert(); } };
}

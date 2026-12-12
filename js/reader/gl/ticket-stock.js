// A single, static Three.js paper finish under the real DOM print.
// No camera, interaction, animation loop, or image of the reference is used.
import { bakeGl, warmGl } from './runtime.js?v=gl12';
const cache = new Map();

const paper = `
uniform vec2 uRes;
uniform float uSeam;
uniform vec4 uShade, uFiber;
varying vec2 vUv;
float grain(vec2 v) {
  vec3 p=fract(vec3(v.xyx)*0.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float soft(vec2 q){
  vec2 i=floor(q),f=fract(q);
  f=f*f*(3.-2.*f);
  return mix(mix(grain(i),grain(i+vec2(1.,0.)),f.x),
     mix(grain(i+vec2(0.,1.)),grain(i+vec2(1.,1.)),f.x),f.y);
}
void main(){
  vec2 uv=vUv,px=uv*uRes;
  float fleck=grain(floor(px));
  float filament=soft(px*vec2(.16,.78)+vec2(39.,5.));
  float clouds=soft(px*.026)+.35*soft(px*.071)-.66;
  float edge=min(min(px.x,uRes.x-px.x),min(px.y,uRes.y-px.y));
  float wear=exp(-edge*.20)*(.16+.11*soft(px*.14));
  float fold=exp(-abs(px.x-uSeam*uRes.x)*.55)*.066;
  float pits=pow(max(0.,(filament-.56)*2.27),1.7)*.063;
  float relief=(filament-.5)*.18+(fleck-.5)*.13;
  float topLight=uv.y*.057;
  float dark=clamp(wear+fold+pits+max(0.,clouds*.16+relief-.018),0.,.33);
  float lift=clamp(max(0.,topLight-relief-clouds*.07),0.,.15);
  float a=clamp(dark*uShade.a+lift*uFiber.a,0.,.35);
  vec3 color=(uShade.rgb*dark*uShade.a+uFiber.rgb*lift*uFiber.a)/max(a,.0001);
  gl_FragColor=vec4(color*a,a);
}`;

function makeStock(seam) {
  return (T, tools) => {
    const t=(name,fallback)=>new T.Vector4(...tools.tokenColor(name,fallback));
    const uniforms = { uRes:{value:new T.Vector2(1,1)}, uSeam:{value:seam},
      uShade:{value:t('--color-ticket-fiber-low',[.24,.16,.085,.6])},
      uFiber:{value:t('--color-ticket-fiber-high',[1,.96,.84,.7])} };
    const scene=new T.Scene();
    scene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms,transparent:true,premultipliedAlpha:true,depthWrite:false,
      vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:paper,
    })));
    return { scene,camera:new T.Camera(),update(_t,_dt,w,h){ uniforms.uRes.value.set(w,h); } };
  };
}

export function mountTicketStock(node) {
  let stopped=false,observer,frame=0,shown='';
  const wrap=node.querySelector('.ticket-stock');
  if(!wrap)return ()=>{};
  const render=()=>{
    frame=0;
    if(stopped||!node.isConnected)return;
    const w=node.offsetWidth,h=node.offsetHeight;
    if(w<40||h<30)return;
    const seam=(node.querySelector('.ticket-main')?.offsetWidth??w*.71)/w;
    const key=[w,h,seam.toFixed(3),Math.min(globalThis.devicePixelRatio||1,2)].join(':');
    if(key===shown)return;
    let source=cache.get(key);
    if(!source){
      source=bakeGl(makeStock(seam),w,h);
      if(!source)return;
      cache.set(key,source);
      if(cache.size>8)cache.delete(cache.keys().next().value);
    }
    const canvas=document.createElement('canvas');
    canvas.width=source.width;canvas.height=source.height;
    canvas.getContext('2d')?.drawImage(source,0,0);
    wrap.replaceChildren(canvas);
    node.classList.add('ticket-stock-ready');
    shown=key;
  };
  const schedule=()=>{if(!frame&&!stopped)frame=requestAnimationFrame(render);};
  Promise.resolve(warmGl()).then(T=>{
    if(stopped||!T||!node.isConnected)return;
    schedule();
    if(typeof ResizeObserver==='function'){observer=new ResizeObserver(schedule);observer.observe(node);}
  }).catch(()=>{});
  return ()=>{
    stopped=true;
    cancelAnimationFrame(frame);
    observer?.disconnect();
  };
}

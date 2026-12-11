// 3단계 연출을 진짜 3D 물체·빛으로 다시 그려요.
// 눈뜨기·문틈(전환) / 문틈 빛·CCTV·비상등·전등 잔광·필름 빛샘·시야 가림(화면) / 유리깨짐·스포트라이트(덮개)
// - 문짝·경광등·형광등·조명기·유리 조각은 three.js 메시와 조명으로, 빛줄기는 부피감 있는 원뿔·빛살 셰이더로 그려요.
// - 셰이더는 미리 곱한 알파(rgb*a, a)로 내보내요. 색은 모두 tokens.css 변수에서 읽어요.
import { NOISE, vec4u, layerMaterial, quad, pick, dpr } from './effects.js?v=2';
import { overlay, ease, clamp01, envelope } from './effects2.js?v=5';

const smooth = (x) => { const e = clamp01(x); return e * e * (3 - 2 * e); };
const rand = (a, b) => a + Math.random() * (b - a);

/** z=0 평면이 화면에 꼭 맞는 원근 카메라 (세로 -1~1, 가로 -비율~비율) */
function view3d(THREE, fov = 35) {
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 60);
  const dist = 1 / Math.tan((fov * Math.PI) / 360);
  camera.position.set(0, 0, dist);
  let asp = 0;
  return {
    camera, dist,
    get asp() { return asp; },
    /** 비율이 바뀌었으면 true */
    fit(w, h) {
      const a = w / h;
      if (Math.abs(a - asp) < 1e-4) return false;
      asp = a; camera.aspect = a; camera.updateProjectionMatrix();
      return true;
    },
  };
}
/** 토큰 색(sRGB) → 조명 계산용 색 */
const lin = (THREE, c) => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
const rgba = (c, a = c[3]) => `rgba(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)}, ${a})`;

/** 빛줄기처럼 더해지는 셰이더 재질 */
const glowMaterial = (THREE, uniforms, vertexShader, fragmentShader, extra = {}) => new THREE.ShaderMaterial({
  uniforms, vertexShader, fragmentShader, transparent: true, premultipliedAlpha: true,
  depthWrite: false, blending: THREE.AdditiveBlending, ...extra,
});
/** 화면 전체 덮개 (3D 장면 맨 뒤에 깔려요) */
const backdrop = (THREE, uniforms, fragment) => {
  const mesh = quad(THREE, layerMaterial(THREE, uniforms, fragment));
  mesh.renderOrder = -10;
  return mesh;
};
/** 빛 속 먼지: 위치는 정점 셰이더가 정해요 */
function motes(THREE, count, uniforms, vertexBody, fragment) {
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { uPx: { value: dpr() }, ...uniforms }, transparent: true, premultipliedAlpha: true,
    depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${NOISE}\nuniform float uPx; varying float vA;\n${vertexBody}`,
    fragmentShader: `varying float vA;\n${fragment}`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 5;
  return points;
}

/* ───────── 전환: 눈뜨기 — 속눈썹 달린 눈꺼풀이 흐릿하게 열렸다 한 번 깜빡이고, 초점이 맞아요 ───────── */
export const eyelidsCut = () => (THREE, tools) => overlay(THREE, {
  uOpen: { value: 0 }, uBlur: { value: 1 },
  uLid: vec4u(THREE, tools.tokenColor('--color-gl-lid', [0.05, 0.03, 0.03, 1])),
  uGlow: vec4u(THREE, tools.tokenColor('--color-gl-lid-glow', [0.5, 0.12, 0.1, 0.5])),
  uSkin: vec4u(THREE, tools.tokenColor('--color-gl-skin', [0.47, 0.2, 0.17, 1])),
  uLash: vec4u(THREE, tools.tokenColor('--color-gl-lash', [0.04, 0.02, 0.02, 1])),
  uVeil: vec4u(THREE, tools.tokenColor('--color-gl-veil', [0.98, 0.96, 0.94, 0.5])),
  uBokeh: vec4u(THREE, tools.tokenColor('--color-gl-bokeh', [1, 0.92, 0.78, 0.45])),
  uGlint: vec4u(THREE, tools.tokenColor('--color-gl-glint', [1, 1, 1, 0.85])),
}, `uniform float uOpen, uBlur; uniform vec4 uLid, uGlow, uSkin, uLash, uVeil, uBokeh, uGlint;
float lidY(float wx, float o, float s, float c){ return o * s * (1. - c * wx * wx); }
float lashes(float d, float wx, float x, float dens, float len0, float seed, float dir){
  float best = 0.;
  for (int j = 0; j < 2; j++) {
    float xs = x * dens + float(j) * .5;
    float id = floor(xs); float f = fract(xs) - .5;
    float h = h21(vec2(id, seed + float(j) * 7.));
    float len = (len0 * (.6 + .6 * h)) * (1. - .45 * wx * wx);
    float t = clamp(-d / len, 0., 1.);
    float curve = (wx * 1.3 + (h - .5) * .8) * t * t * 1.6 * dir;
    float w = mix(.42, .16, t);
    float body = smoothstep(w, 0., abs(f - curve)) * smoothstep(len, len * .5, -d) * step(0., -d + .01);
    best = max(best, body * step(.3, h) * (.5 + .5 * h));
  }
  return best;
}
void main(){
  vec2 p = (vUv - .5) * 2.;
  float wx = p.x;
  float up = lidY(wx, uOpen, 1.2, .32) - .04 + .03 * sin(wx * 2.2 + .7) * min(uOpen, 1.);
  float lo = -lidY(wx, uOpen, .62, .2) - .1 * (1. - min(uOpen, 1.));
  float dU = p.y - up, dL = lo - p.y;
  float d = max(dU, dL);
  // 눈꺼풀: 빛이 피부를 지나 붉게 비치고, 가장자리일수록 얇아 밝아요
  float edge = exp(-max(d, 0.) * 6.);
  float veins = fbm(vec2(p.x * uAsp * 4., p.y * 3.) + uT * .15);
  vec3 lid = mix(uLid.rgb, uGlow.rgb, uGlow.a * (.35 + .5 * veins) * (1. - uOpen * .3) * (.4 + .6 * smoothstep(1.2, 0., abs(p.y))));
  lid = mix(lid, uSkin.rgb, edge * .45);
  // 열린 틈: 아직 초점이 안 맞아 뿌옇고, 불빛이 동그랗게 번져 보여요
  float bk = 0.;
  for (int i = 0; i < 10; i++) {
    float fi = float(i);
    vec2 c = vec2((h21(vec2(fi, 1.)) * 2. - 1.) * uAsp, h21(vec2(fi, 2.)) * 1.5 - .6);
    c += vec2(sin(uT * .7 + fi), cos(uT * .5 + fi)) * .015;
    float r = (.06 + .13 * h21(vec2(fi, 3.))) * (.4 + .6 * uBlur);
    float dd = length(vec2(p.x * uAsp, p.y) - c);
    float disc = smoothstep(r, r * .9, dd) * (.45 + .55 * smoothstep(r * .55, r * .95, dd));
    bk += disc * (.35 + .65 * h21(vec2(fi, 4.)));
  }
  float va = uVeil.a * uBlur;
  vec4 o = vec4(uVeil.rgb * va, va);
  float ba = clamp(bk, 0., 1.) * uBokeh.a * uBlur;
  o = o * (1. - ba) + vec4(uBokeh.rgb * ba, ba);
  // 눈꺼풀이 눈 위에 드리우는 그늘
  float sh = exp(-max(-d, 0.) * 6.) * .5 * (1. - smoothstep(.9, 1.8, uOpen));
  o = o * (1. - sh) + vec4(uLid.rgb * sh, sh);
  // 속눈썹 (위는 길고 촘촘, 아래는 짧고 성기게)
  // 눈 바로 앞이라 초점이 안 맞아 흐릿한 속눈썹 그림자
  float fringe = exp(-max(-dU, 0.) / .06) * step(dU, .0) * .35;
  float la = max(max(lashes(dU, wx, p.x * uAsp, 16., .16, 1., 1.), fringe), lashes(dL, wx, p.x * uAsp, 10., .05, 9., -.6) * .35);
  la *= uLash.a * .6 * smoothstep(.02, .15, uOpen);
  // 눈물막 반짝임
  float rim = (exp(-abs(dU) * 60.) * .4 + exp(-abs(dL) * 50.) * .7) * uGlint.a * .45 * smoothstep(.03, .2, uOpen);
  float soft = .015 + .09 * uBlur;
  float cov = smoothstep(-soft, soft, d);
  o = mix(o, vec4(lid * uLid.a, uLid.a), cov);
  la *= 1. - cov * .6;
  o = o * (1. - la) + vec4(uLash.rgb * la, la);
  rim *= 1. - cov;
  o = o * (1. - rim) + vec4(uGlint.rgb * rim, rim);
  gl_FragColor = o * (1. - smoothstep(.9, 1., uK));
}`, (u, k, t) => {
  // 감김 → 살짝 뜸(파르르) → 깜빡 → 활짝, 초점은 마지막에 맞아요
  const flutter = Math.sin(t * 38) * 0.02 * smooth((k - 0.1) / 0.1) * (1 - smooth((k - 0.34) / 0.05));
  u.uOpen.value = k < 0.08 ? 0
    : k < 0.36 ? 0.32 * ease((k - 0.08) / 0.28) + flutter
      : k < 0.46 ? 0.32 - 0.27 * smooth((k - 0.36) / 0.1)
        : 0.05 + 2.85 * smooth((k - 0.46) / 0.46);
  u.uBlur.value = 1 - smooth((k - 0.5) / 0.42);
});

/* ───────── 전환: 문틈 — 나무 문 두 짝이 이쪽으로 열리며, 틈으로 빛과 먼지가 쏟아져요 ───────── */
function woodTexture(THREE, tools, base, grain, edge) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = rgba(base, 1); g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 150; i++) {
    const x0 = Math.random() * 256, amp = rand(2, 9), freq = rand(0.006, 0.02), ph = Math.random() * 6;
    g.strokeStyle = rgba(grain, rand(0.05, 0.22)); g.lineWidth = rand(0.6, 2.2);
    g.beginPath();
    for (let y = 0; y <= 512; y += 8) g.lineTo(x0 + Math.sin(y * freq + ph) * amp, y);
    g.stroke();
  }
  // 움푹한 판 두 개: 위·왼쪽은 그늘, 아래·오른쪽은 빛
  for (const [y0, y1] of [[44, 228], [270, 468]]) {
    const x0 = 40, x1 = 216, b = 9;
    g.fillStyle = rgba(edge, 0.55); g.fillRect(x0, y0, x1 - x0, b); g.fillRect(x0, y0, b, y1 - y0);
    g.fillStyle = rgba(base, 0.0);
    g.strokeStyle = rgba(grain, 0.5); g.lineWidth = 2; g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    g.strokeStyle = rgba(tools.tokenColor('--color-gl-glint', [1, 1, 1, 0.8]), 0.16); g.lineWidth = 3;
    g.beginPath(); g.moveTo(x1, y0 + b); g.lineTo(x1, y1); g.lineTo(x0 + b, y1); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
export const doorCut = () => (THREE, tools) => {
  const scene = new THREE.Scene();
  const v = view3d(THREE, 40);
  const gap = tools.tokenColor('--color-cine-gap', [1, 0.88, 0.7, 1]);
  const wood = tools.tokenColor('--color-gl-wood', [0.24, 0.15, 0.1, 1]);
  const grain = tools.tokenColor('--color-gl-wood-2', [0.12, 0.07, 0.04, 1]);
  const metal = tools.tokenColor('--color-gl-metal', [0.75, 0.66, 0.5, 1]);
  const tex = woodTexture(THREE, tools, wood, grain, tools.tokenColor('--color-gl-door', [0.08, 0.06, 0.05, 1]));
  const doorMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0, transparent: true });
  const knobMat = new THREE.MeshStandardMaterial({ color: lin(THREE, metal), roughness: 0.25, metalness: 1, transparent: true });
  const box = new THREE.BoxGeometry(1, 2.12, 0.07);
  const knobGeo = new THREE.SphereGeometry(0.032, 24, 16);
  const doors = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    const leaf = new THREE.Mesh(box, doorMat);
    const knob = new THREE.Mesh(knobGeo, knobMat);
    pivot.add(leaf, knob);
    scene.add(pivot);
    return { side, pivot, leaf, knob };
  });
  // 조명: 어두운 방 + 문 너머 빛이 문짝 가장자리와 이쪽 바닥을 비춰요
  scene.add(new THREE.AmbientLight(lin(THREE, gap), 0.18));
  const key = new THREE.DirectionalLight(lin(THREE, gap), 0.35); key.position.set(0.3, 1, 2); scene.add(key);
  const spill = new THREE.PointLight(lin(THREE, gap), 0, 6, 1.4); spill.position.set(0, 0, 0.7); scene.add(spill);
  const behind = new THREE.PointLight(lin(THREE, gap), 3, 5, 1.2); behind.position.set(0, 0.2, -0.6); scene.add(behind);
  // 문 너머: 하얗게 타는 빛과 빛살
  const shared = { uT: { value: 0 }, uOpen: { value: 0 }, uFade: { value: 1 }, uAsp: { value: 1 }, uGap: vec4u(THREE, gap),
    uGlint: vec4u(THREE, tools.tokenColor('--color-gl-glint', [1, 1, 1, 0.85])) };
  const far = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, premultipliedAlpha: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE}
uniform float uT, uOpen, uFade; uniform vec4 uGap, uGlint; varying vec2 vUv;
void main(){
  vec2 p = vUv - .5;
  float core = exp(-abs(p.x) * 7.) * (.75 + .25 * fbm(vec2(p.y * 3., uT * .5)));
  float a = clamp(.65 + core * .5, 0., 1.) * uFade;
  vec3 col = mix(uGap.rgb, uGlint.rgb, core * .6);
  gl_FragColor = vec4(col * a, a);
}`,
  }));
  far.position.z = -0.9;
  scene.add(far);
  // 이쪽으로 쏟아지는 빛살 (문 틈 폭에 맞춰 퍼져요)
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMaterial(THREE, shared,
    'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    `${NOISE}
uniform float uT, uOpen, uFade, uAsp; uniform vec4 uGap; varying vec2 vUv;
void main(){
  vec2 p = (vUv - .5) * vec2(2. * uAsp, 2.);
  float w = .01 + uOpen * uAsp * .9;
  float ang = atan(p.x, 1.4 - p.y * .3);
  float streak = .55 + .45 * fbm(vec2(ang * 18., uT * .25));
  float beam = exp(-max(abs(p.x) - w, 0.) * (3.5 - uOpen * 2.)) * streak;
  float seam = exp(-abs(p.x) * 220.) * (1. - uOpen) * 1.4;
  float a = clamp((beam * (.25 + uOpen * .55) + seam) * uGap.a, 0., 1.) * uFade;
  gl_FragColor = vec4(uGap.rgb * a, a);
}`, { depthTest: false }));
  rays.position.z = 0.35;
  rays.renderOrder = 4;
  scene.add(rays);
  const dust = motes(THREE, 220, shared, `uniform float uT, uOpen, uFade, uAsp;
void main(){ vec3 s = position;
  vec2 p = vec2((s.x * 2. - 1.) * uAsp, fract(s.y + uT * (.02 + .03 * s.z)) * 2. - 1.);
  p.x += sin(uT * .8 + s.z * 20.) * .03;
  float w = .02 + uOpen * uAsp * .9;
  vA = exp(-max(abs(p.x) - w, 0.) * 4.) * (.4 + .6 * sin(uT * 3. + s.x * 50.)) * uOpen * uFade;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, .2 + s.z * .4, 1.); gl_PointSize = (1.5 + s.z * 3.) * uPx; }`,
  `uniform vec4 uGap; void main(){ float a = vA * uGap.a * smoothstep(.5, 0., length(gl_PointCoord - .5)); gl_FragColor = vec4(uGap.rgb * a, a); }`);
  scene.add(dust);
  return {
    scene, camera: v.camera,
    update(t, dt, w, h, k) {
      if (v.fit(w, h)) {
        const a = v.asp;
        for (const d of doors) {
          d.pivot.position.set(d.side * a, 0, 0);
          d.leaf.scale.x = a + 0.01;
          d.leaf.position.x = -d.side * (a / 2);
          d.knob.position.set(-d.side * (a - 0.09), -0.05, 0.05);
        }
        const H = 2 * (v.dist + 0.9) / v.dist * 1.05;
        far.scale.set(H * a, H, 1);
        const H2 = 2 * (v.dist - 0.35) / v.dist * 1.05;
        rays.scale.set(H2 * a, H2, 1);
        shared.uAsp.value = a;
      }
      // 틈이 살짝 → 잠깐 멈칫 → 활짝
      const angle = smooth(k / 0.22) * 0.13 + smooth((k - 0.3) / 0.5) * 1.85;
      for (const d of doors) d.pivot.rotation.y = d.side * angle;
      const open = clamp01(1 - Math.cos(Math.min(angle, Math.PI / 2)));
      const fade = 1 - smooth((k - 0.72) / 0.26);
      shared.uT.value = t; shared.uOpen.value = open; shared.uFade.value = fade;
      doorMat.opacity = knobMat.opacity = 1 - smooth((k - 0.74) / 0.2);
      spill.intensity = 2.2 * open * fade;
      behind.intensity = 3 * fade;
    },
    dispose() { tex.dispose(); },
  };
};

/* ───────── 화면: 문틈 빛 — 문 아래 틈에서 빛살이 부채꼴로 퍼지고, 지나가는 발이 빛살을 끊어요 ───────── */
const GAP_LIGHT = `
uniform float uWalk, uStep, uAsp, uEnv;
float gapOpen(float x){ return smoothstep(.04, .14, x) * smoothstep(.96, .86, x); }
float feet(float x){
  float b = 0.;
  for (int i = 0; i < 2; i++) {
    float fx = uWalk + float(i) * .1;
    float lift = max(0., sin(uStep + float(i) * 3.14159));
    b = max(b, smoothstep(.05, .032, abs(x - fx)) * (1. - lift * .55));
  }
  return b;
}
float gapLight(vec2 uv, float t){
  float y0 = .065;
  vec2 V = vec2(.5, -.85);
  vec2 q = (uv - V) * vec2(uAsp, 1.);
  float s = (y0 - V.y) / max(uv.y - V.y, .001);
  float sx = V.x + q.x * s / uAsp;
  float lit = gapOpen(sx) * (1. - feet(sx));
  float up = max(uv.y - y0, 0.);
  float shafts = .55 + .45 * fbm(vec2(sx * 26., t * .35));
  return lit * shafts * exp(-up * 2.6) * step(y0, uv.y);
}`;
export const doorGap = (look = {}) => (THREE, tools) => {
  const shared = { uT: { value: 0 }, uWalk: { value: -1 }, uStep: { value: 0 }, uAsp: { value: 1 }, uEnv: { value: 0 },
    uGapC: vec4u(THREE, pick(tools, '--color-cine-gap', look.color, [1, 0.88, 0.7, 1])),
    uDust: vec4u(THREE, tools.tokenColor('--color-gl-dust', [1, 0.95, 0.8, 0.9])) };
  const scene = new THREE.Scene();
  scene.add(quad(THREE, layerMaterial(THREE, { ...shared,
    uLamp: vec4u(THREE, pick(tools, '--color-cine-lamp', look.color, [0.95, 0.87, 0.7, 0.4])),
    uDim: vec4u(THREE, tools.tokenColor('--color-gl-dim', [0.1, 0.08, 0.05, 0.72])),
  }, `${NOISE}${GAP_LIGHT}
uniform float uT; uniform vec4 uGapC, uLamp, uDim; varying vec2 vUv;
void main(){
  float L = gapLight(vUv, uT);
  float y0 = .065;
  float slit = exp(-abs(vUv.y - y0) * 170.) * gapOpen(vUv.x) * (1. - feet(vUv.x) * .9);
  float floorGlow = exp(-max(y0 - vUv.y, 0.) * 30.) * step(vUv.y, y0) * gapOpen(vUv.x) * (1. - feet(vUv.x)) * .35;
  float la = clamp(L * uLamp.a * 1.6 + slit * uGapC.a + floorGlow * uLamp.a, 0., 1.) * uEnv;
  float da = uDim.a * .8 * uEnv * (1. - la);
  vec3 col = uDim.rgb * da + mix(uLamp.rgb, uGapC.rgb, clamp(slit + L * .4, 0., 1.)) * la;
  float a = clamp(da + la, 0., 1.);
  gl_FragColor = vec4(col, a);
}`)));
  scene.add(motes(THREE, 260, shared, `${GAP_LIGHT}
uniform float uT;
void main(){ vec3 s = position;
  vec2 uv = vec2(fract(s.x + sin(uT * .3 + s.z * 9.) * .02), fract(s.y * .6 + uT * (.01 + .02 * s.z)));
  vA = gapLight(uv, uT) * (.5 + .5 * sin(uT * 2.5 + s.x * 60.)) * uEnv;
  gl_Position = vec4(uv * 2. - 1., 0., 1.); gl_PointSize = (1.2 + s.z * 2.6) * uPx; }`,
  `uniform vec4 uDust; void main(){ float a = vA * uDust.a * smoothstep(.5, 0., length(gl_PointCoord - .5)); gl_FragColor = vec4(uDust.rgb * a, a); }`));
  return {
    scene, camera: new THREE.Camera(),
    update(t, dt, w, h, k) {
      shared.uT.value = t; shared.uAsp.value = w / h;
      shared.uEnv.value = envelope(k, 0.14, 0.72);
      const walk = clamp01((k - 0.2) / 0.62);
      shared.uWalk.value = k < 0.2 ? -1 : -0.2 + walk * 1.3;
      shared.uStep.value = walk * 13;
    },
  };
};

/* ───────── 화면: CCTV 프레임 누락 — 브라운관 주사선·색 번짐·말려 올라가는 잡음 띠, 멈춘 순간 화면이 찢겨요 ───────── */
export const cctvNoise = () => (THREE, tools) => overlay(THREE, {
  uNoise: vec4u(THREE, tools.tokenColor('--color-gl-noise', [0.86, 0.9, 0.88, 0.35])),
  uScan: vec4u(THREE, tools.tokenColor('--color-gl-scan', [0.7, 0.86, 0.78, 0.12])),
  uTint: vec4u(THREE, tools.tokenColor('--color-gl-cctv', [0.45, 0.78, 0.62, 0.12])),
  uDark: vec4u(THREE, tools.tokenColor('--color-gl-dark', [0.02, 0.02, 0.04, 0.8])),
  uG1: vec4u(THREE, tools.tokenColor('--color-gl-glitch-1', [1, 0.24, 0.35, 0.5])),
  uG2: vec4u(THREE, tools.tokenColor('--color-gl-glitch-2', [0.24, 0.86, 1, 0.5])),
}, `uniform vec4 uNoise, uScan, uTint, uDark, uG1, uG2;
void main(){
  vec2 px = vUv * uRes;
  vec2 c = vUv - .5;
  float frame = floor(uT * 24.);
  float freeze = smoothstep(.46, .5, uK) * smoothstep(.64, .6, uK);
  // 브라운관: 둥근 모서리 그늘과 초록빛
  vec2 bc = c * (1. + dot(c, c) * .35);
  float corner = smoothstep(.36, .62, max(abs(bc.x) * 1.05, abs(bc.y)) + length(bc) * .25);
  vec4 o = vec4(uTint.rgb * uTint.a, uTint.a);
  float ca = corner * uDark.a * .55;
  o = o * (1. - ca) + vec4(uDark.rgb * ca, ca);
  // 주사선 (두 줄마다 어둡게, 천천히 흐르는 밝기 띠)
  float scan = (.5 + .5 * sin((px.y + uT * 40.) * 3.14159 / 1.5)) * uScan.a;
  o = o * (1. - scan * .5) + vec4(uScan.rgb * scan * .5, scan * .5);
  // 말려 올라가는 잡음 띠 (VHS)
  float bandY = fract(.15 - uT * .32);
  float band = exp(-pow((vUv.y - bandY) * 16., 2.));
  float rowN = h21(vec2(floor(px.y / 2.), frame));
  float streak = band * step(.6, rowN) * (.25 + .45 * h21(vec2(floor(px.x / 40.), floor(px.y / 2.) + frame)));
  // 멈춘 순간: 가로로 찢긴 줄, 빨강·파랑으로 어긋난 색, 눈보라
  float row = floor(px.y / (3. + 9. * h21(vec2(floor(px.y / 24.), frame))));
  float tear = step(.86, h21(vec2(row, frame))) * freeze;
  float shift = (h21(vec2(row, frame + 1.)) - .5) * .5;
  float split = step(.5, h21(vec2(floor((vUv.x + shift) * (2. + 5. * h21(vec2(row, 5.)))), row)));
  float snow = h21(px + frame * 17.);
  float speck = step(1. - (.03 + freeze * .4), snow);
  float na = clamp((streak * .6 + speck * (.5 + freeze)) * uNoise.a, 0., 1.);
  o = o * (1. - na) + vec4(uNoise.rgb * na, na);
  vec4 g = split > .5 ? uG1 : uG2;
  float ga = tear * g.a * (.35 + .4 * h21(vec2(floor(px.x / 3.), row))) * step(.3, h21(vec2(floor((vUv.x + shift) * 9.), row + 2.)));
  o = o * (1. - ga) + vec4(g.rgb * ga, ga);
  // 가장자리 색 번짐
  float fringe = smoothstep(.3, .5, abs(c.x)) * .35 * (uG1.a + uG2.a) * .5;
  vec3 fc = c.x < 0. ? uG2.rgb : uG1.rgb;
  o = o * (1. - fringe * .4) + vec4(fc * fringe * .4, fringe * .4);
  // 멈추기 직전 화면이 하얗게 번쩍
  float flash = exp(-abs(uK - .48) * 60.) * .35;
  o = o * (1. - flash) + vec4(uNoise.rgb * flash, flash);
  gl_FragColor = o * uEnv;
}`, (u, k) => { u.uEnv.value = envelope(k, 0.1, 0.8); });

/* ───────── 화면: 비상등 훑기 — 천장의 경광등이 돌며 붉은 빛기둥이 방을 한 바퀴 쓸어요 ───────── */
export const emergencySweep = (look = {}) => (THREE, tools) => {
  const scene = new THREE.Scene();
  const v = view3d(THREE, 35);
  const alert = pick(tools, '--color-gl-alert', look.color, [0.9, 0.12, 0.12, 0.55]);
  const metal = tools.tokenColor('--color-gl-metal-dark', [0.2, 0.2, 0.22, 1]);
  const glint = tools.tokenColor('--color-gl-glint', [1, 1, 1, 0.85]);
  const shared = { uT: { value: 0 }, uEnv: { value: 0 }, uFace: { value: 0 }, uAlert: vec4u(THREE, alert), uGlint: vec4u(THREE, glint),
    uDim: vec4u(THREE, tools.tokenColor('--color-gl-dark', [0.02, 0.02, 0.04, 0.8])), uSrc: { value: new THREE.Vector2(0.5, 1) }, uAsp: { value: 1 } };
  // 방: 어둡게 + 빛이 이쪽을 향할 때 붉게 물들어요
  scene.add(backdrop(THREE, shared, `${NOISE}
uniform float uT, uEnv, uFace, uAsp; uniform vec4 uAlert, uDim, uGlint; uniform vec2 uSrc; varying vec2 vUv;
void main(){
  vec2 d = (vUv - uSrc) * vec2(uAsp, 1.);
  float r = length(d);
  float halo = exp(-r * 5.) * (.35 + .65 * uFace);
  float wash = uFace * uFace * .55;
  float la = clamp((halo + wash) * uAlert.a, 0., 1.) * uEnv;
  float da = uDim.a * .5 * uEnv * (1. - la);
  vec3 col = uDim.rgb * da + uAlert.rgb * la;
  float flare = exp(-abs(d.y) * 60.) * exp(-abs(d.x) * 1.5) * uFace * uFace * .6 * uEnv;
  col += uGlint.rgb * flare;
  float a = clamp(da + la + flare, 0., 1.);
  gl_FragColor = vec4(col, a);
}`));
  const beacon = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.07, 40),
    new THREE.MeshStandardMaterial({ color: lin(THREE, metal), metalness: 0.85, roughness: 0.35, transparent: true }));
  base.position.y = 0.035;
  const domeMat = new THREE.MeshPhysicalMaterial({ color: lin(THREE, alert), emissive: lin(THREE, alert), emissiveIntensity: 0.15,
    roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.82 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.16, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), domeMat);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 12), new THREE.MeshBasicMaterial({ color: lin(THREE, glint), transparent: true }));
  bulb.position.y = -0.06;
  beacon.add(base, dome, bulb);
  // 회전하는 반사경과 빛기둥
  const spin = new THREE.Group();
  spin.position.y = -0.06;
  const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 24, 1, true, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: lin(THREE, glint), metalness: 1, roughness: 0.15, side: THREE.DoubleSide, transparent: true }));
  mirror.rotation.y = Math.PI / 2;
  const coneGeo = new THREE.ConeGeometry(0.62, 3.2, 48, 1, true);
  coneGeo.translate(0, -1.6, 0);
  coneGeo.rotateX(-Math.PI / 2 + 0.32);
  const beam = new THREE.Mesh(coneGeo, glowMaterial(THREE, shared,
    `varying vec3 vN, vV; varying float vL;
void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz);
  vL = length(position) / 3.2; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    `${NOISE}
uniform float uT, uEnv; uniform vec4 uAlert, uGlint; varying vec3 vN, vV; varying float vL;
void main(){
  float face = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
  float fall = pow(1. - clamp(vL, 0., 1.), 1.6) * smoothstep(0., .04, vL);
  float haze = .7 + .3 * fbm(vec2(vL * 6. - uT * .8, face * 3.));
  float a = clamp(face * fall * haze * uAlert.a * 1.3, 0., 1.) * uEnv;
  vec3 col = mix(uAlert.rgb, uGlint.rgb, fall * face * .35);
  gl_FragColor = vec4(col * a, a);
}`, { side: THREE.DoubleSide, depthTest: false }));
  beam.renderOrder = 3;
  spin.add(mirror, beam);
  beacon.add(spin);
  scene.add(beacon);
  scene.add(new THREE.AmbientLight(lin(THREE, glint), 0.18));
  const keyL = new THREE.DirectionalLight(lin(THREE, glint), 1.6); keyL.position.set(-1.2, 0.4, 2); scene.add(keyL);
  const glow = new THREE.PointLight(lin(THREE, alert), 2, 3, 1.5);
  glow.position.set(0, 0.9, 0.5);
  scene.add(glow);
  // 돔 안쪽 줄무늬 (렌즈 골)
  const ribs = new THREE.Mesh(new THREE.SphereGeometry(0.162, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, premultipliedAlpha: true, depthWrite: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec4 uGlint; uniform float uEnv; varying vec3 vP;
void main(){ float r = smoothstep(.75, 1., abs(sin(atan(vP.z, vP.x) * 14.))) * .22 * smoothstep(-.16, -.04, vP.y);
  float a = r * uEnv * uGlint.a; gl_FragColor = vec4(uGlint.rgb * a, a); }`,
  }));
  beacon.add(ribs);
  const fadeMats = [base.material, domeMat, bulb.material, mirror.material];
  return {
    scene, camera: v.camera,
    update(t, dt, w, h, k) {
      v.fit(w, h);
      shared.uAsp.value = v.asp;
      beacon.position.set(0, 0.97, 0);
      beacon.scale.setScalar(0.8);
      shared.uSrc.value.set(0.5, 0.92);
      const env = envelope(k, 0.12, 0.8);
      // 옆을 보던 빛이 이쪽을 한 번 지나 반대편으로
      const angle = -2.3 + 4.6 * k;
      spin.rotation.y = angle;
      const face = Math.max(0, Math.cos(angle));
      shared.uT.value = t; shared.uEnv.value = env; shared.uFace.value = Math.pow(face, 3);
      domeMat.emissiveIntensity = 0.15 + 1.6 * Math.pow(face, 4);
      glow.intensity = 3 * Math.pow(face, 2) * env;
      for (const m of fadeMats) m.opacity = (m === domeMat ? 0.88 : 1) * env;
    },
  };
};

/* ───────── 화면: 전등 잔광 — 천장 형광등이 떨리다 꺼지고, 양 끝 필라멘트가 식으며 눈에 잔상이 남아요 ───────── */
export const lampAfterglow = (look = {}) => (THREE, tools) => {
  const scene = new THREE.Scene();
  const v = view3d(THREE, 35);
  const tube = tools.tokenColor('--color-gl-tube', [0.92, 0.96, 1, 0.9]);
  const ember = tools.tokenColor('--color-gl-ember', [1, 0.5, 0.1, 1]);
  const shared = { uT: { value: 0 }, uOn: { value: 1 }, uCool: { value: 0 }, uOff: { value: 0 }, uEnv: { value: 1 }, uAsp: { value: 1 },
    uLen: { value: 0.7 }, uY: { value: 0.88 }, uDrift: { value: 0 },
    uTube: vec4u(THREE, tube), uEmber: vec4u(THREE, ember),
    uLamp: vec4u(THREE, pick(tools, '--color-cine-lamp', look.color, [0.95, 0.87, 0.7, 0.5])),
    uGhost: vec4u(THREE, tools.tokenColor('--color-gl-ghost', [0.58, 0.55, 1, 0.42])),
    uDark: vec4u(THREE, tools.tokenColor('--color-gl-dark', [0.02, 0.02, 0.04, 0.8])) };
  // 방 어둠 + 꺼진 뒤 눈에 남는 보랏빛 잔상
  scene.add(backdrop(THREE, shared, `${NOISE}
uniform float uT, uOn, uOff, uEnv, uAsp, uLen, uY, uDrift; uniform vec4 uLamp, uGhost, uDark, uTube; varying vec2 vUv;
void main(){
  vec2 p = vec2((vUv.x - .5) * 2. * uAsp, vUv.y * 2. - 1.);
  vec2 g = p - vec2(sin(uT * .9) * .03, uY - uDrift);
  float bar = length(max(abs(g) - vec2(uLen * .5, 0.), 0.));
  float ghost = exp(-bar * bar * 140.) * (.75 + .25 * sin(uT * 3.)) * uOff * uGhost.a;
  float halo = exp(-bar * 3.2) * uLamp.a * uOn;
  float room = exp(-max(uY - p.y, 0.) * 1.2) * uLamp.a * .35 * uOn;
  float la = clamp(halo + room, 0., 1.);
  float da = uDark.a * .85 * (1. - uOn) * (1. - ghost) ;
  vec4 o = vec4(uDark.rgb * da, da);
  o = o * (1. - la) + vec4(mix(uLamp.rgb, uTube.rgb, halo) * la, la);
  o = o * (1. - ghost) + vec4(uGhost.rgb * ghost, ghost);
  gl_FragColor = o * uEnv;
}`));
  const fixture = new THREE.Group();
  const metal = tools.tokenColor('--color-gl-metal-dark', [0.2, 0.2, 0.22, 1]);
  const housingMat = new THREE.MeshStandardMaterial({ color: lin(THREE, metal), metalness: 0.7, roughness: 0.4, transparent: true });
  const housing = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 0.1), housingMat);
  housing.position.set(0, 0.045, -0.04);
  const tubeMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1, 28, 1, true), new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, premultipliedAlpha: true,
    vertexShader: 'varying float vX; varying vec3 vN; void main(){ vX = position.y + .5; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uOn, uCool, uEnv; uniform vec4 uTube, uEmber; varying float vX; varying vec3 vN;
void main(){
  float ends = max(smoothstep(.09, .0, vX), smoothstep(.91, 1., vX));
  float hot = ends * uCool;
  float glass = .25 + .35 * pow(max(vN.y, 0.), 4.) + .25 * (1. - abs(vN.z));
  vec3 col = mix(uTube.rgb * glass, uTube.rgb, uOn);
  col = mix(col, uEmber.rgb, hot * (1. - uOn));
  float a = clamp(.35 + uOn * .65 + hot, 0., 1.) * uEnv;
  gl_FragColor = vec4(col * a, a);
}`,
  }));
  tubeMesh.rotation.z = Math.PI / 2;
  const capGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.04, 20);
  const caps = [-1, 1].map((side) => { const cap = new THREE.Mesh(capGeo, housingMat); cap.rotation.z = Math.PI / 2; cap.userData.side = side; return cap; });
  fixture.add(housing, tubeMesh, ...caps);
  scene.add(fixture);
  // 켜져 있을 때 번지는 빛
  const bloom = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMaterial(THREE, shared,
    'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    `uniform float uOn, uEnv; uniform vec4 uTube; varying vec2 vUv;
void main(){ vec2 d = (vUv - .5) * vec2(1., 6.); float g = exp(-dot(d, d) * 3.5) * uOn * uEnv * uTube.a; gl_FragColor = vec4(uTube.rgb * g, g); }`, { depthTest: false }));
  bloom.renderOrder = 4;
  fixture.add(bloom);
  scene.add(new THREE.AmbientLight(lin(THREE, tube), 0.4));
  const key = new THREE.DirectionalLight(lin(THREE, tube), 0.6); key.position.set(0, -1, 2); scene.add(key);
  return {
    scene, camera: v.camera,
    update(t, dt, w, h, k) {
      if (v.fit(w, h)) {
        const len = Math.min(1.25, v.asp * 1.5);
        shared.uLen.value = len; shared.uAsp.value = v.asp;
        tubeMesh.scale.y = len; housing.scale.x = len + 0.1;
        for (const cap of caps) cap.position.x = cap.userData.side * (len / 2 + 0.01);
        bloom.scale.set(len * 1.9, 0.9, 1);
      }
      fixture.position.set(0, shared.uY.value, 0);
      // 0~.18 켜짐(끝으로 갈수록 떨림) → 꺼짐 → 필라멘트 식고 잔상이 천천히 흘러내려요
      const off = k > 0.24;
      const flick = k < 0.1 ? 1 : (Math.sin(t * 67) + Math.sin(t * 23)) > -0.3 ? 1 : 0.15;
      shared.uOn.value = off ? 0 : flick;
      const since = Math.max(0, k - 0.24) / 0.76;
      shared.uCool.value = off ? Math.exp(-since * 4.5) : 0.4;
      shared.uOff.value = off ? Math.exp(-since * 2.2) * smooth(since / 0.06) : 0;
      shared.uDrift.value = since * 0.18;
      shared.uT.value = t;
      shared.uEnv.value = Math.min(1, clamp01(k / 0.05), clamp01((1 - k) / 0.18));
      housingMat.opacity = shared.uEnv.value;
    },
  };
};

/* ───────── 화면: 필름 빛샘 — 일렁이는 주황·빨강 빛이 가장자리를 태우고, 필름 입자·먼지·긁힘이 지나가요 ───────── */
export const filmLeak = (look = {}) => (THREE, tools) => overlay(THREE, {
  uFilm: vec4u(THREE, pick(tools, '--color-cine-film', look.color, [0.89, 0.46, 0.2, 0.45])),
  uFilm2: vec4u(THREE, tools.tokenColor('--color-gl-film-2', [1, 0.77, 0.35, 0.5])),
  uFilm3: vec4u(THREE, tools.tokenColor('--color-gl-film-3', [0.86, 0.24, 0.24, 0.35])),
  uHot: vec4u(THREE, tools.tokenColor('--color-gl-glint', [1, 1, 1, 0.85])),
  uSpeck: vec4u(THREE, tools.tokenColor('--color-gl-speck', [0.12, 0.08, 0.05, 0.55])),
}, `uniform vec4 uFilm, uFilm2, uFilm3, uHot, uSpeck;
vec3 ramp(float i){
  vec3 c = mix(uFilm3.rgb, uFilm.rgb, smoothstep(.15, .45, i));
  c = mix(c, uFilm2.rgb, smoothstep(.5, .8, i));
  return mix(c, uHot.rgb, smoothstep(.86, 1., i));
}
void main(){
  vec2 p = vec2(vUv.x * uAsp, vUv.y);
  float frame = floor(uT * 24.);
  vec2 w = p + vec2(fbm(p * 1.6 + uT * .25), fbm(p * 1.6 - uT * .2 + 4.)) * .55;
  // 왼쪽 가장자리에서 스며드는 큰 빛샘 + 오른쪽 위 모서리 빛샘 (시간에 따라 위치가 흘러요)
  float i1 = smoothstep(.85, 0., vUv.x + (fbm(w * 2.) - .5) * .55 - .12 * sin(uT * 1.1)) * smoothstep(1.05, .15, abs(vUv.y - .5 - .15 * sin(uT * .6)));
  vec2 cc = vec2(1.05 * uAsp, 1.02 - uK * .35);
  float i2 = smoothstep(.95, 0., length(p - cc) + (fbm(w * 2.4 + 9.) - .5) * .5);
  float burst = exp(-abs(uK - .45) * 9.) * smoothstep(.6, 0., vUv.x) * .5;
  float I = clamp(max(i1, i2 * .9) + burst, 0., 1.);
  float gate = .9 + .1 * h21(vec2(frame, 1.));
  float la = clamp(I * (uFilm.a + .25) * gate, 0., 1.);
  vec4 o = vec4(ramp(I) * la, la);
  // 필름 입자
  float grain = h21(vUv * uRes * .5 + frame * 7.3) - .5;
  float ga = abs(grain) * .09;
  o = o * (1. - ga) + vec4((grain > 0. ? uHot.rgb : uSpeck.rgb) * ga, ga);
  // 먼지 몇 점과 머리카락 한 올 (프레임마다 바뀜)
  float dust = 0.;
  for (int i = 0; i < 6; i++) {
    vec2 c = vec2(h21(vec2(frame, float(i))) * uAsp, h21(vec2(float(i), frame + 3.)));
    float r = .002 + .005 * h21(vec2(frame + float(i), 9.));
    dust = max(dust, smoothstep(r, r * .3, length(p - c)) * step(.45, h21(vec2(frame, float(i) + 20.))));
  }
  vec2 hc = vec2(h21(vec2(frame, 40.)) * uAsp, h21(vec2(frame, 41.)));
  float hair = smoothstep(.0025, .0008, abs(length(p - hc) - .05)) * step(.0, p.x - hc.x) * step(.8, h21(vec2(frame, 42.)));
  // 세로 긁힘 (조금씩 흔들려요)
  float sx = .22 + .5 * h21(vec2(floor(uT * 4.), 50.)) + sin(uT * 30.) * .002;
  float scratch = smoothstep(.0015, 0., abs(vUv.x - sx)) * step(.4, h21(vec2(frame, 51.))) * .6;
  float da = clamp((dust + hair) * uSpeck.a, 0., 1.);
  o = o * (1. - da) + vec4(uSpeck.rgb * da, da);
  float sa = scratch * uHot.a;
  o = o * (1. - sa) + vec4(uHot.rgb * sa, sa);
  // 따뜻한 비네트
  float vig = smoothstep(.45, .95, length((vUv - .5) * vec2(1.1, 1.))) * .3;
  o = o * (1. - vig) + vec4(uFilm3.rgb * .3 * vig, vig);
  gl_FragColor = o * uEnv;
}`, (u, k) => { u.uEnv.value = envelope(k, 0.2, 0.62); });

/* ───────── 화면: 시야 가림 — 아주 가까이 스치는 사람의 흐릿한 실루엣, 등 뒤의 빛이 윤곽에 걸려요 ───────── */
export const passingShadow = (look = {}) => (THREE, tools) => overlay(THREE, {
  uX: { value: -1 }, uVel: { value: 0 },
  uShade: vec4u(THREE, pick(tools, '--color-cine-shadow', look.color, [0.05, 0.06, 0.08, 0.89])),
  uRim: vec4u(THREE, tools.tokenColor('--color-gl-rim', [0.67, 0.75, 0.9, 0.35])),
}, `uniform float uX, uVel; uniform vec4 uShade, uRim;
float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float person(vec2 p){
  float head = length((p - vec2(.02, 1.02)) / vec2(1., 1.15)) - .19;
  float neck = sdBox(p - vec2(.0, .8), vec2(.07, .08), .04);
  float shoulders = sdBox(p - vec2(0., .56), vec2(.5, .14), .14);
  float torso = sdBox(p - vec2(0., .05), vec2(.42, .5), .2);
  return smin(smin(head, neck, .06), smin(shoulders, torso, .1), .08);
}
void main(){
  float cover = 0., rim = 0.;
  for (int i = 0; i < 9; i++) {
    float o = (float(i) / 8. - .5) * uVel;
    vec2 p = vec2((vUv.x - uX - o) * uAsp, vUv.y);
    float d = person(p);
    cover += smoothstep(.07, -.07, d);
    rim += smoothstep(.06, 0., abs(d + .03)) * step(0., -p.x);
  }
  cover /= 9.; rim /= 9.;
  float ao = exp(-max(person(vec2((vUv.x - uX) * uAsp, vUv.y)), 0.) * 4.) * .3;
  float a = clamp(max(cover, ao) * uShade.a, 0., 1.) * uEnv;
  vec3 col = uShade.rgb;
  float ra = rim * uRim.a * uEnv * cover;
  vec4 o = vec4(col * a, a);
  o = o * (1. - ra) + vec4(uRim.rgb * ra, ra);
  gl_FragColor = o;
}`, (u, k) => {
  u.uEnv.value = envelope(k, 0.2, 0.7);
  const x = -0.55 + 0.75 * Math.sin((Math.PI / 2) * smooth(k / 0.85));
  u.uVel.value = Math.abs(x - (u.uX.value === -1 ? x : u.uX.value)) * 8 + 0.03;
  u.uX.value = x;
});

/* ───────── 덮개: 유리깨짐 — 한 점에서 금이 번지고, 유리 조각마다 빛이 다르게 반사되다 가운데 조각이 떨어져요 ───────── */
export const glassCrack = () => (THREE, tools) => {
  const scene = new THREE.Scene();
  const v = view3d(THREE, 35);
  const cu = [rand(0.36, 0.64), rand(0.44, 0.64)];
  const shared = { uT: { value: 0 }, uGrow: { value: 0 }, uFallT: { value: 0 }, uEnv: { value: 1 }, uOff: { value: new THREE.Vector2() },
    uGlass: vec4u(THREE, tools.tokenColor('--color-gl-glass', [0.75, 0.82, 0.9, 0.08])),
    uLine: vec4u(THREE, tools.tokenColor('--color-gl-crack', [1, 1, 1, 0.9])),
    uShade: vec4u(THREE, tools.tokenColor('--color-gl-crack-shade', [0.08, 0.1, 0.14, 0.55])),
    uGlint: vec4u(THREE, tools.tokenColor('--color-gl-glint', [1, 1, 1, 0.85])) };
  const FALL_VS = `attribute vec3 aCenter, aTilt; attribute vec4 aFall; attribute float aD;
uniform float uFallT; uniform vec2 uOff;
varying vec3 vN, vW; varying float vD, vFall, vH;
mat3 rot(vec3 a, float t){ float c = cos(t), s = sin(t), C = 1. - c;
  return mat3(c + a.x*a.x*C, a.y*a.x*C + a.z*s, a.z*a.x*C - a.y*s,
              a.x*a.y*C - a.z*s, c + a.y*a.y*C, a.z*a.y*C + a.x*s,
              a.x*a.z*C + a.y*s, a.y*a.z*C - a.x*s, c + a.z*a.z*C); }
void main(){
  float ft = max(0., uFallT - aFall.y) * aFall.x;
  mat3 R = rot(normalize(vec3(aFall.z - .5, aFall.w - .5, .35)), ft * (1.5 + aFall.z * 4.));
  vec3 p = aCenter + R * (position - aCenter) + vec3((aFall.w - .5) * .3 * ft, -1.9 * ft * ft, ft * .5);
  vN = R * normalize(vec3(aTilt.xy, 1.));
  vec4 wp = modelMatrix * vec4(p, 1.); vW = wp.xyz; vD = aD; vFall = ft; vH = aTilt.z;
  gl_Position = projectionMatrix * viewMatrix * wp;
  gl_Position.xy += uOff * gl_Position.w;
}`;
  const shardMat = new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: FALL_VS,
    fragmentShader: `uniform float uGrow, uEnv; uniform vec4 uGlass, uGlint, uShade; varying vec3 vN, vW; varying float vD, vFall, vH;
void main(){
  vec3 V = normalize(vW - cameraPosition);
  vec3 N = normalize(vN);
  vec3 R = reflect(V, N);
  float win = smoothstep(.05, .0, abs(R.x * .8 - R.y + .06 + vH * .05)) * .8;
  float spot = pow(max(0., 1. - length(R.xy - vec2(.14, .18)) / .16), 2.);
  float fres = pow(1. - abs(dot(V, N)), 4.) * .6;
  float shine = clamp(win + spot + fres, 0., 1.);
  float on = step(vD, uGrow * 1.3 + .02);
  float a = clamp(uGlass.a * (.6 + vH) + shine * .5, 0., 1.) * uEnv * on;
  vec3 col = mix(uGlass.rgb, uGlint.rgb, shine);
  col = mix(col, uShade.rgb, (1. - shine) * vH * .5);
  gl_FragColor = vec4(col * a, a);
}`,
  });
  const lineFs = (token) => `uniform float uGrow, uEnv; uniform vec4 ${token}; varying float vD, vFall, vH;
void main(){ float a = ${token}.a * step(vD, uGrow) * uEnv * (.55 + .45 * vH) * (1. - clamp(vFall * 3., 0., 1.) * .5); gl_FragColor = vec4(${token}.rgb * a, a); }`;
  const lineMat = new THREE.ShaderMaterial({ uniforms: shared, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, vertexShader: FALL_VS, fragmentShader: lineFs('uLine') });
  const shadeU = { ...shared, uOff: { value: new THREE.Vector2() } };
  const shadeMat = new THREE.ShaderMaterial({ uniforms: shadeU, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, vertexShader: FALL_VS, fragmentShader: lineFs('uShade') });
  let shards = null, lines = null, shade = null;
  function build(asp) {
    for (const m of [shards, lines, shade]) if (m) { scene.remove(m); m.geometry.dispose(); }
    const c = new THREE.Vector2((cu[0] * 2 - 1) * asp, cu[1] * 2 - 1);
    const N = 18, RINGS = [0, 0.035, 0.1, 0.2, 0.36, 0.62, 4];
    const ang = Array.from({ length: N }, (_, i) => ((i + rand(-0.32, 0.32)) / N) * Math.PI * 2);
    const P = (i, j) => {
      const a = ang[i % N];
      const r = RINGS[j] * (j === 0 || j === RINGS.length - 1 ? 1 : 1 + (((i * 7 + j * 13) % 11) / 11 - 0.5) * 0.4);
      return new THREE.Vector3(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, 0);
    };
    const pts = []; for (let i = 0; i < N; i++) { pts[i] = []; for (let j = 0; j < RINGS.length; j++) pts[i][j] = P(i, j); }
    const pos = [], cen = [], tilt = [], fall = [], dist = [];
    const lpos = [], lcen = [], ltilt = [], lfall = [], ldist = [];
    const ringLine = new Map();
    const keep = (key, p) => { if (!ringLine.has(key)) ringLine.set(key, Math.random() < p); return ringLine.get(key); };
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < RINGS.length - 1; j++) {
        const q = [pts[i][j], pts[(i + 1) % N][j], pts[(i + 1) % N][j + 1], pts[i][j + 1]];
        const center = q.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(0.25);
        const tl = [rand(-0.13, 0.13), rand(-0.13, 0.13), Math.random()];
        const drop = (j <= 1 && Math.random() < 0.75) || (j === 2 && Math.random() < 0.35);
        const fl = [drop ? 1 : 0, rand(0, 0.35), Math.random(), Math.random()];
        const d0 = center.distanceTo(new THREE.Vector3(c.x, c.y, 0));
        for (const k of [0, 1, 2, 0, 2, 3]) {
          pos.push(q[k].x, q[k].y, 0); cen.push(center.x, center.y, 0); tilt.push(...tl); fall.push(...fl);
          dist.push(q[k].distanceTo(new THREE.Vector3(c.x, c.y, 0)) * 0.5 + d0 * 0.5);
        }
        // 이 조각의 테두리 금: 방사선은 거의 다, 고리는 띄엄띄엄
        const edges = [[0, 1, `r${i},${j}`, j === 0 ? 0 : 0.72], [3, 0, `s${i},${j}`, j >= 4 ? 0.8 : 1], [1, 2, `s${(i + 1) % N},${j}`, j >= 4 ? 0.8 : 1], [2, 3, `r${i},${j + 1}`, 0.72]];
        for (const [a, b, key, p] of edges) {
          if (!keep(key, p)) continue;
          for (const k of [a, b]) {
            lpos.push(q[k].x, q[k].y, 0); lcen.push(center.x, center.y, 0); ltilt.push(...tl); lfall.push(...fl);
            ldist.push(q[k].distanceTo(new THREE.Vector3(c.x, c.y, 0)));
          }
        }
      }
    }
    const make = (P0, C0, T0, F0, D0) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3));
      g.setAttribute('aCenter', new THREE.Float32BufferAttribute(C0, 3));
      g.setAttribute('aTilt', new THREE.Float32BufferAttribute(T0, 3));
      g.setAttribute('aFall', new THREE.Float32BufferAttribute(F0, 4));
      g.setAttribute('aD', new THREE.Float32BufferAttribute(D0, 1));
      return g;
    };
    shards = new THREE.Mesh(make(pos, cen, tilt, fall, dist), shardMat);
    const lg = make(lpos, lcen, ltilt, lfall, ldist);
    shade = new THREE.LineSegments(lg, shadeMat);
    lines = new THREE.LineSegments(lg, lineMat);
    for (const [m, order] of [[shards, 1], [shade, 2], [lines, 3]]) { m.frustumCulled = false; m.renderOrder = order; scene.add(m); }
  }
  // 깨지는 순간 흩어지는 유리 가루
  const burst = motes(THREE, 90, { ...shared, uC: { value: new THREE.Vector2() } }, `uniform float uFallT, uEnv; uniform vec2 uC;
void main(){ vec3 s = position; float t = uFallT + .45;
  float a = s.x * 6.2832; vec2 dir = vec2(cos(a), sin(a)) * (.3 + s.y * 1.2);
  vec3 p = vec3(uC + dir * t - vec2(0., 1.4 * t * t), s.z * 1.5 * t);
  vA = exp(-t * 2.5) * (.5 + .5 * sin(t * 40. + s.z * 30.)) * uEnv;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); gl_PointSize = (1.5 + s.z * 3.5) * uPx; }`,
  `uniform vec4 uGlint; void main(){ float a = vA * uGlint.a * smoothstep(.5, 0., length(gl_PointCoord - .5)); gl_FragColor = vec4(uGlint.rgb * a, a); }`);
  scene.add(burst);
  // 깨지는 순간의 번쩍임
  const flashU = { uFlash: { value: 0 }, uC: { value: new THREE.Vector2(cu[0], cu[1]) }, uAsp: { value: 1 }, uGlint: shared.uGlint };
  scene.add(backdrop(THREE, flashU, `uniform float uFlash, uAsp; uniform vec2 uC; uniform vec4 uGlint; varying vec2 vUv;
void main(){ float r = length((vUv - uC) * vec2(uAsp, 1.)); float a = clamp(uFlash * (.35 + exp(-r * 9.) * .65), 0., 1.) * uGlint.a; gl_FragColor = vec4(uGlint.rgb * a, a); }`));
  return {
    scene, camera: v.camera,
    update(t, dt, w, h, k) {
      if (v.fit(w, h)) {
        build(v.asp);
        burst.material.uniforms.uC.value.set((cu[0] * 2 - 1) * v.asp, cu[1] * 2 - 1);
        flashU.uAsp.value = v.asp;
        shadeU.uOff.value.set(2.4 / w, -2.4 / h);
      }
      const ms = t / Math.max(k, 1e-3);
      // 금은 두 번에 걸쳐 번져요: 탁 → 끼익
      shared.uGrow.value = ease(k / 0.07) * 0.32 + ease((k - 0.18) / 0.2) * 1.4;
      shared.uFallT.value = Math.max(0, k - 0.45) * (Number.isFinite(ms) ? ms : 2.2);
      shared.uT.value = t;
      shared.uEnv.value = 1 - smooth((k - 0.84) / 0.16);
      flashU.uFlash.value = Math.exp(-k * 45);
    },
  };
};

/* ───────── 덮개: 스포트라이트 — 천장 조명기에서 내려오는 부피감 있는 빛기둥, 바닥의 빛 웅덩이와 떠다니는 먼지 ───────── */
export const spotlight = (look = {}) => (THREE, tools) => {
  const scene = new THREE.Scene();
  const v = view3d(THREE, 35);
  const spot = pick(tools, '--color-gl-spot', look.color, [1, 0.95, 0.84, 0.3]);
  const glint = tools.tokenColor('--color-gl-glint', [1, 1, 1, 0.85]);
  const APEX = new THREE.Vector3(0.05, 1.08, 0), POOL = new THREE.Vector3(0, -0.5, 0), R = 0.58;
  const shared = { uT: { value: 0 }, uEnv: { value: 0 }, uAsp: { value: 1 }, uSpot: vec4u(THREE, spot), uGlint: vec4u(THREE, glint),
    uDark: vec4u(THREE, tools.tokenColor('--color-gl-spot-dark', [0.02, 0.02, 0.04, 0.86])),
    uApex: { value: new THREE.Vector2() }, uPool: { value: new THREE.Vector2() }, uR: { value: R } };
  // 바깥 어둠과 바닥의 빛 웅덩이 (원뿔이 비추는 자리만 밝아요)
  scene.add(backdrop(THREE, shared, `${NOISE}
uniform float uT, uEnv, uAsp, uR; uniform vec4 uSpot, uDark, uGlint; uniform vec2 uApex, uPool; varying vec2 vUv;
void main(){
  vec2 p = vec2((vUv.x - .5) * 2. * uAsp, vUv.y * 2. - 1.);
  vec2 ax = uPool - uApex; float L = length(ax); vec2 dir = ax / L;
  vec2 v = p - uApex; float along = dot(v, dir) / L; float side = abs(dot(v, vec2(-dir.y, dir.x)));
  float hw = mix(.03, uR, clamp(along, 0., 1.2));
  float cone = smoothstep(hw, hw * .55, side) * smoothstep(-.02, .05, along) * smoothstep(1.25, 1., along);
  vec2 e = (p - uPool) / vec2(uR * 1.05, uR * .3);
  float pool = smoothstep(1., .55, length(e));
  float hot = smoothstep(.75, 0., length(e)) * .6;
  float light = clamp(max(cone * .62, pool), 0., 1.);
  float da = uDark.a * (1. - light) * uEnv;
  float la = (pool * .55 + hot * .4) * uSpot.a * uEnv * (.92 + .08 * fbm(e * 3. + uT * .2));
  vec3 col = uDark.rgb * da + mix(uSpot.rgb, uGlint.rgb, hot) * la;
  gl_FragColor = vec4(col, clamp(da + la, 0., 1.));
}`));
  const rig = new THREE.Group();
  const coneGeo = new THREE.ConeGeometry(R, 1, 64, 1, true);
  coneGeo.translate(0, -0.5, 0);
  const beam = new THREE.Mesh(coneGeo, glowMaterial(THREE, shared,
    `varying vec3 vN, vV; varying float vL; varying vec2 vA;
void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz);
  vL = -position.y; vA = vec2(atan(position.z, position.x), vL); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    `${NOISE}
uniform float uT, uEnv; uniform vec4 uSpot, uGlint; varying vec3 vN, vV; varying float vL; varying vec2 vA;
void main(){
  float face = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
  float haze = .65 + .35 * fbm(vec2(vA.x * 2.5, vA.y * 3. - uT * .25));
  float fall = (1. - vL * .45) * smoothstep(0., .05, vL);
  float a = clamp(face * haze * fall * uSpot.a * 1.6, 0., 1.) * uEnv;
  vec3 col = mix(uSpot.rgb, uGlint.rgb, face * .4 * (1. - vL));
  gl_FragColor = vec4(col * a, a);
}`, { side: THREE.DoubleSide, depthTest: false }));
  beam.renderOrder = 3;
  const metal = tools.tokenColor('--color-gl-metal-dark', [0.2, 0.2, 0.22, 1]);
  const canMat = new THREE.MeshStandardMaterial({ color: lin(THREE, metal), metalness: 0.8, roughness: 0.35, transparent: true });
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.26, 36), canMat);
  can.position.y = 0.11;
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.115, 36), new THREE.MeshBasicMaterial({ color: lin(THREE, glint), transparent: true }));
  lens.rotation.x = Math.PI / 2; lens.position.y = -0.021;
  const flare = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), glowMaterial(THREE, shared,
    'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    `uniform float uEnv; uniform vec4 uGlint; varying vec2 vUv; void main(){ vec2 d = vUv - .5; float g = (exp(-dot(d, d) * 60.) + exp(-abs(d.y) * 90.) * exp(-abs(d.x) * 6.) * .4) * uEnv * uGlint.a; gl_FragColor = vec4(uGlint.rgb * g, g); }`, { depthTest: false }));
  flare.renderOrder = 6;
  const head = new THREE.Group();
  head.add(can, lens);
  rig.add(beam, head);
  scene.add(rig, flare);
  scene.add(new THREE.AmbientLight(lin(THREE, glint), 0.3));
  const key = new THREE.DirectionalLight(lin(THREE, spot), 0.8); key.position.set(-1, 1, 2); scene.add(key);
  // 빛 속 먼지
  const dust = motes(THREE, 240, { ...shared, uA3: { value: APEX }, uP3: { value: POOL } }, `uniform float uT, uEnv, uR; uniform vec3 uA3, uP3;
void main(){ vec3 s = position;
  float along = fract(s.x + uT * (.015 + .02 * s.z));
  float ang = s.y * 6.2832 + uT * .2; float rr = sqrt(s.z) * .85;
  vec3 axis = uP3 - uA3; vec3 dir = normalize(axis);
  vec3 u = normalize(cross(dir, vec3(0., 0., 1.))); vec3 w = cross(dir, u);
  vec3 p = uA3 + axis * along + (u * cos(ang) + w * sin(ang)) * rr * uR * along;
  vA = (.35 + .65 * pow(.5 + .5 * sin(uT * 2. + s.x * 70.), 3.)) * smoothstep(.05, .2, along) * uEnv;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); gl_PointSize = (1.2 + s.z * 2.8) * uPx; }`,
  `uniform vec4 uGlint; void main(){ float a = vA * uGlint.a * .8 * smoothstep(.5, 0., length(gl_PointCoord - .5)); gl_FragColor = vec4(uGlint.rgb * a, a); }`);
  scene.add(dust);
  const project = (p3, out) => { const q = p3.clone().project(v.camera); out.set(q.x * v.asp, q.y); };
  return {
    scene, camera: v.camera,
    update(t, dt, w, h, k) {
      if (v.fit(w, h)) {
        shared.uAsp.value = v.asp;
        rig.position.copy(APEX);
        const axis = POOL.clone().sub(APEX);
        rig.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), axis.clone().normalize());
        beam.scale.set(1, axis.length(), 1);
        flare.position.copy(APEX).add(new THREE.Vector3(0, -0.04, 0.05));
        project(APEX, shared.uApex.value); project(POOL, shared.uPool.value);
      }
      // 켜질 때 '틱, 틱' 두 번 깜빡여요
      const on = k < 0.12 ? (Math.sin(t * 55) > -0.1 ? ease(k / 0.12) : 0.2) : 1;
      shared.uT.value = t;
      shared.uEnv.value = on * clamp01((1 - k) / 0.15);
      canMat.opacity = lens.material.opacity = clamp01((1 - k) / 0.15);
    },
  };
};

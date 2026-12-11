// three.js로 그리는 연출들. 각 함수는 runtime.playGl(make, ms)에 넘길 make를 만들어요.
// 셰이더는 '미리 곱한 알파'(rgb*a, a)로 내보내요. 색은 모두 tokens.css 변수에서 읽어요.

export const QUAD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * vnoise(p); p *= 2.03; a *= .5; } return v; }
`;

export const vec4u = (THREE, c) => ({ value: new THREE.Vector4(c[0], c[1], c[2], c[3]) });
export const layerMaterial = (THREE, uniforms, fragmentShader, extra = {}) => new THREE.ShaderMaterial({
  uniforms, vertexShader: QUAD_VS, fragmentShader, transparent: true, premultipliedAlpha: true,
  depthTest: false, depthWrite: false, ...extra,
});
export const quad = (THREE, material) => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  return mesh;
};
export const dpr = () => Math.min(globalThis.devicePixelRatio || 1, 1.5);
/** 작가가 고른 색이 있으면 그 색(투명도는 토큰 것), 없으면 토큰 색 */
export const pick = (tools, token, color, fallback) => {
  const base = tools.tokenColor(token, fallback);
  if (!color) return base;
  const own = tools.cssColor(color, base);
  return [own[0], own[1], own[2], base[3]];
};

/* ───────── 빗물 유리창: 김 서린 창이 걷히고 물방울이 흘러내려요 ───────── */
export const rainGlass = (look = {}) => (THREE, tools) => {
  const scene = new THREE.Scene(), camera = new THREE.Camera();
  const uniforms = {
    uT: { value: 0 }, uK: { value: 0 }, uAsp: { value: 1 },
    uFog: vec4u(THREE, pick(tools, '--color-gl-fog', look.color, [0.85, 0.88, 0.92, 0.7])),
    uHi: vec4u(THREE, tools.tokenColor('--color-gl-glint', [1, 1, 1, 0.8])),
    uSh: vec4u(THREE, tools.tokenColor('--color-gl-drop-shade', [0.1, 0.12, 0.16, 0.4])),
  };
  scene.add(quad(THREE, layerMaterial(THREE, uniforms, NOISE + `
uniform float uT, uK, uAsp; uniform vec4 uFog, uHi, uSh; varying vec2 vUv;
vec3 staticDrops(vec2 uv, float s){
  vec2 st = uv * s; vec2 id = floor(st); vec2 f = fract(st) - .5;
  float n = h21(id); vec2 c = (vec2(h21(id + 3.1), h21(id + 7.7)) - .5) * .6;
  float r = .08 + .18 * fract(n * 31.);
  float d = length((f - c) * vec2(1., 1.15));
  float m = smoothstep(r, r * .6, d) * step(.4, n);
  return vec3((f - c) / r * m, m);
}
vec4 slideDrops(vec2 uv, float t){
  float cols = 7.; float id = floor(uv.x * cols); float n = h21(vec2(id, 4.));
  float y = 1.15 - fract(t * (.08 + .1 * n) + n) * 1.4;
  float x = fract(uv.x * cols) - .5 + sin(uv.y * 18. + n * 6.) * .07;
  vec2 d = vec2(x / cols * uAsp, uv.y - y);
  float r = .016 + .01 * n;
  float m = smoothstep(r, r * .55, length(d * vec2(1., .8)));
  float trail = smoothstep(.12, .02, abs(x)) * smoothstep(y, y + .45, uv.y) * step(y, 1.2);
  return vec4(d / r * m, m, trail);
}
void main(){
  vec2 p = vec2(vUv.x * uAsp, vUv.y);
  vec3 a = staticDrops(p, 13.), b = staticDrops(p + 5., 24.);
  vec4 s = slideDrops(vUv, uT);
  float drop = max(max(a.z, b.z), s.z);
  float ny = a.y * a.z + b.y * b.z * .7 + s.y * s.z;   // 물방울 안의 위아래 (빛 방향)
  float fade = 1. - smoothstep(.82, 1., uK);
  float clear = smoothstep(.12, .62, uK);
  float fogA = uFog.a * (1. - clear) * (1. - s.w * .9) * (1. - drop) * fade;
  float hi = drop * smoothstep(.15, .9, -ny) * uHi.a * fade;
  float sh = drop * smoothstep(.2, .95, ny) * uSh.a * fade;
  vec3 col = uFog.rgb * fogA;
  col = col * (1. - sh) + uSh.rgb * sh;  float al = fogA + sh * (1. - fogA);
  col = col * (1. - hi) + uHi.rgb * hi;  al = al + hi * (1. - al);
  gl_FragColor = vec4(col, al);
}`)));
  return { scene, camera, update(t, dt, w, h, k) { uniforms.uT.value = t; uniforms.uK.value = k; uniforms.uAsp.value = w / h; } };
};

/* ───────── 빛과 먼지: 주변이 어두워지고 빛줄기 안에서만 먼지가 반짝여요 ───────── */
const BEAM = `
uniform float uO, uAsp;
float beam(vec2 uv){ vec2 src = vec2(-.08, 1.12); vec2 dir = normalize(vec2(.55, -1.)); vec2 v = uv - src; v.x *= uAsp;
  float along = dot(v, dir); vec2 perp = v - dir * along; float w = .04 + along * .3 * uO;
  return smoothstep(w, w * .3, length(perp)) * smoothstep(0., .18, along) * smoothstep(1.7, .5, along); }
`;
export const dustLight = (look = {}) => (THREE, tools) => {
  const scene = new THREE.Scene(), camera = new THREE.Camera();
  const shared = { uT: { value: 0 }, uO: { value: 0 }, uAsp: { value: 1 } };
  const uniforms = { ...shared,
    uDim: vec4u(THREE, tools.tokenColor('--color-gl-dim', [0.05, 0.04, 0.04, 0.55])),
    uBeam: vec4u(THREE, pick(tools, '--color-gl-beam', look.color, [1, 0.9, 0.7, 0.4])) };
  scene.add(quad(THREE, layerMaterial(THREE, uniforms, NOISE + BEAM + `
uniform float uT; uniform vec4 uDim, uBeam; varying vec2 vUv;
void main(){
  float b = beam(vUv);
  float ang = atan(vUv.x + .08, 1.12 - vUv.y);
  float rays = .55 + .55 * fbm(vec2(ang * 14., uT * .12));
  float dim = uDim.a * uO * (1. - b * .92);
  float lit = uBeam.a * b * rays * uO;
  vec3 col = uDim.rgb * dim; float al = dim;
  col = col * (1. - lit) + uBeam.rgb * lit; al = al + lit * (1. - al);
  gl_FragColor = vec4(col, al);
}`)));
  const N = 520, pos = new Float32Array(N * 3);
  for (let i = 0; i < N * 3; i++) pos[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = { ...shared, uDust: vec4u(THREE, tools.tokenColor('--color-gl-dust', [1, 0.95, 0.8, 0.9])), uPx: { value: dpr() } };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: dust, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
    vertexShader: NOISE + BEAM + `uniform float uT, uPx; varying float vA;
      void main(){ vec3 s = position; float t = uT * (.015 + .02 * s.z);
        vec2 uv = fract(s.xy + vec2(sin(uT * .2 + s.z * 30.) * .02 + t * .6, -t + fbm(s.xy * 5. + uT * .05) * .08));
        vA = beam(uv) * (.55 + .45 * sin(uT * (1. + s.z * 3.) + s.x * 40.)) * uO;
        gl_Position = vec4(uv * 2. - 1., 0., 1.); gl_PointSize = (1.5 + s.z * 3.) * uPx; }`,
    fragmentShader: `uniform vec4 uDust; varying float vA;
      void main(){ float a = vA * uDust.a * smoothstep(.5, 0., length(gl_PointCoord - .5)); gl_FragColor = vec4(uDust.rgb * a, a); }`,
  }));
  points.frustumCulled = false;
  scene.add(points);
  return { scene, camera, update(t, dt, w, h, k) {
    const open = Math.min(1, k / 0.35), close = k > 0.8 ? (1 - k) / 0.2 : 1;
    shared.uT.value = t; shared.uO.value = (1 - Math.pow(1 - open, 3)) * close; shared.uAsp.value = w / h;
  } };
};

/* ───────── 전환: 불탐 — 종이가 모서리부터 타들어가며 새 장면이 드러나요 ───────── */
export const burnCut = () => (THREE, tools) => {
  const scene = new THREE.Scene(), camera = new THREE.Camera();
  const uniforms = { uP: { value: 0 }, uT: { value: 0 }, uAsp: { value: 1 },
    uPaper: vec4u(THREE, tools.tokenColor('--color-bg', [1, 1, 1, 1])),
    uChar: vec4u(THREE, tools.tokenColor('--color-gl-char', [0.3, 0.18, 0.1, 1])),
    uEmber: vec4u(THREE, tools.tokenColor('--color-gl-ember', [1, 0.5, 0.1, 1])) };
  scene.add(quad(THREE, layerMaterial(THREE, uniforms, NOISE + `
uniform float uP, uT, uAsp; uniform vec4 uPaper, uChar, uEmber; varying vec2 vUv;
void main(){
  vec2 p = vec2(vUv.x * uAsp, vUv.y);
  float n = fbm(p * 5.) * .32 + length((vUv - vec2(1., 0.)) * vec2(uAsp, 1.)) * .7;   // 오른쪽 아래 모서리부터
  float e = n - uP * (.4 + .7 * max(uAsp, 1.) + .1);
  if (e <= 0.) { float glow = smoothstep(.02, 0., -e) * .5; gl_FragColor = vec4(uEmber.rgb * glow, glow); return; }
  float scorch = smoothstep(.05, 0., e);
  vec3 col = mix(uPaper.rgb, uChar.rgb, scorch * .85);
  float fl = .6 + .4 * sin(n * 90. + uT * 14.);
  col = mix(col, uEmber.rgb * (1.2 + .3 * fl), smoothstep(.012, 0., e));
  gl_FragColor = vec4(min(col, 1.), 1.);
}`)));
  const N = 160, seed = new Float32Array(N * 3);
  for (let i = 0; i < N * 3; i++) seed[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const emb = { uP: uniforms.uP, uT: uniforms.uT, uEmber: uniforms.uEmber, uPx: { value: dpr() } };
  const sparks = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: emb, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
    vertexShader: `uniform float uP, uT, uPx; varying float vA;
      void main(){ vec3 s = position; float life = fract(uT * .6 + s.x * 7.);
        vec2 start = vec2(1. - s.y * uP * 2.2, -1. + s.z * uP * 2.);
        vec2 p = start + vec2(sin(life * 6. + s.x * 20.) * .06 - life * .12, life * .9);
        vA = (1. - life) * smoothstep(0., .1, uP) * smoothstep(1., .8, uP);
        gl_Position = vec4(p, 0., 1.); gl_PointSize = (2. + 3. * s.z) * (1. - life * .5) * uPx; }`,
    fragmentShader: `uniform vec4 uEmber; varying float vA;
      void main(){ float a = vA * smoothstep(.5, 0., length(gl_PointCoord - .5)); gl_FragColor = vec4(uEmber.rgb * a, a); }`,
  }));
  sparks.frustumCulled = false;
  scene.add(sparks);
  return { scene, camera, update(t, dt, w, h, k) {
    uniforms.uT.value = t; uniforms.uAsp.value = w / h;
    uniforms.uP.value = Math.min(1, Math.max(0, (k - 0.04) / 0.9));
  } };
};

/* ───────── 전환: 책장 — 종이 한 장이 말리며 넘어가요 ───────── */
export const pageCut = () => (THREE, tools) => {
  const scene = new THREE.Scene();
  const fov = 30, dist = 1 / Math.tan((fov / 2) * Math.PI / 180);
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 20);
  camera.position.set(0, 0, dist);
  const geo = new THREE.PlaneGeometry(1, 2, 64, 96);
  const uniforms = { uAxis: { value: 10 }, uR: { value: 0.22 }, uDir: { value: new THREE.Vector2(1, -0.32).normalize() },
    uPaper: vec4u(THREE, tools.tokenColor('--color-bg', [1, 1, 1, 1])),
    uShade: vec4u(THREE, tools.tokenColor('--color-gl-page-shade', [0, 0, 0, 0.35])) };
  const sheet = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
    vertexShader: `uniform float uAxis, uR; uniform vec2 uDir; varying float vTh;
      void main(){ vec3 p = position; float s = dot(p.xy, uDir); float th = 0.; float PI = 3.14159265;
        if (s > uAxis) { float a = (s - uAxis) / uR;
          if (a < PI) { p.xy += uDir * (uAxis + uR * sin(a) - s); p.z = uR * (1. - cos(a)); th = a; }
          else { p.xy += uDir * (2. * uAxis + PI * uR - 2. * s); p.z = 2. * uR; th = PI; } }
        vTh = th; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform vec4 uPaper, uShade; varying float vTh;
      void main(){ float light = gl_FrontFacing ? .78 + .22 * cos(vTh * .85) : .9 + .1 * sin(vTh);
        float dark = (1. - light) * uShade.a * 2.2 + (gl_FrontFacing ? 0. : uShade.a * .25);
        gl_FragColor = vec4(mix(uPaper.rgb, uShade.rgb, clamp(dark, 0., 1.)), 1.); }`,
  }));
  sheet.frustumCulled = false;
  // 말린 종이 아래로 드리우는 그림자
  const shadowU = { uAxis: uniforms.uAxis, uR: uniforms.uR, uDir: uniforms.uDir, uShade: uniforms.uShade };
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 2), new THREE.ShaderMaterial({
    uniforms: shadowU, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uAxis, uR; uniform vec2 uDir; uniform vec4 uShade; varying vec2 vP;
      void main(){ float s = dot(vP, uDir) - uAxis; float a = uShade.a * smoothstep(uR * 2.4, 0., s) * step(0., s);
        gl_FragColor = vec4(uShade.rgb * a, a); }`,
  }));
  shadow.frustumCulled = false;
  scene.add(shadow, sheet);
  let aspect = 0;
  return { scene, camera, update(t, dt, w, h, k) {
    const asp = w / h;
    if (Math.abs(asp - aspect) > 1e-3) {
      // 화면 비율에 맞춰 종이 크기를 다시 만들어요 (셰이더가 실제 좌표로 계산하게)
      aspect = asp; camera.aspect = asp; camera.updateProjectionMatrix();
      const W = asp * 2 * 1.02, H = 2 * 1.02;
      sheet.geometry.dispose(); sheet.geometry = new THREE.PlaneGeometry(W, H, 64, 96);
      shadow.geometry.dispose(); shadow.geometry = new THREE.PlaneGeometry(W, H);
    }
    const d = uniforms.uDir.value, W = asp * 1.02, H = 1.02;
    const ends = [[-W, -H], [W, -H], [-W, H], [W, H]].map(([x, y]) => x * d.x + y * d.y);
    const R = uniforms.uR.value;
    const from = Math.max(...ends), to = Math.min(...ends) - Math.PI * R;
    const e = Math.min(1, Math.max(0, (k - 0.05) / 0.85)), ease = e * e * (3 - 2 * e);
    uniforms.uAxis.value = from + (to - from) * ease;
  } };
};

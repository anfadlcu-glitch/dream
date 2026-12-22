// 운석: 크레이터가 패인 비대칭 암석이 대기 마찰열로 달아오르며 비스듬히 떨어져 글(=지면)에 꽂혀요.
// 부딪히면 섬광 + 카메라 진동 + 달아오른 크레이터 잔상 + 화염구·연기 기둥 + 이중 충격파 + 튀어 튕기는 암석 파편·불티.
// 외부 그림·모델 없이 전부 코드와 캔버스로 그려요. 색은 전부 토큰(tokens.css)에서 읽어요.
// 좌표: 종이(글) 평면 z=0 이 지면, +z(화면 앞쪽)가 위예요. 구멍 자체는 DOM(meteor.js)이 남겨요 (글이 끝날 때까지).
import { clamp, cssVar, paperStage, colorOf, softShadow } from './paper3d.js?v=fxs2';

const rand = (a, b) => a + Math.random() * (b - a);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOut = (t) => 1 - (1 - t) ** 3;
const TAU = Math.PI * 2;

/* ───────── 3D 값 노이즈 + FBM (JS) ───────── */
function noise3(seed) {
  const hash = (x, y, z) => {
    let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 144665) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const n = (x, y, z) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    let fx = x - ix, fy = y - iy, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    const l = (a, b, t) => a + (b - a) * t;
    return l(
      l(l(hash(ix, iy, iz), hash(ix + 1, iy, iz), fx), l(hash(ix, iy + 1, iz), hash(ix + 1, iy + 1, iz), fx), fy),
      l(l(hash(ix, iy, iz + 1), hash(ix + 1, iy, iz + 1), fx), l(hash(ix, iy + 1, iz + 1), hash(ix + 1, iy + 1, iz + 1), fx), fy), fz);
  };
  const fbm = (x, y, z, oct = 4) => {
    let a = 0.5, s = 0, norm = 0;
    for (let i = 0; i < oct; i++) { s += a * n(x, y, z); norm += a; x = x * 2.03 + 1.7; y = y * 2.03 + 3.1; z = z * 2.03 + 5.3; a *= 0.5; }
    return s / norm;
  };
  return { n, fbm };
}

/** 구 위의 무작위 방향 */
const randomDir = (THREE) => new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();

/** 크레이터 자리 (방향, 각 반지름, 깊이) */
const makeCraters = (THREE, count) => Array.from({ length: count }, () => {
  const rho = rand(0.22, 0.5);
  return { d: randomDir(THREE), rho, depth: rand(0.05, 0.11) * (rho / 0.36) };
});

/**
 * 암석 지오메트리: 이십면체 → 다중 옥타브 노이즈로 밀고 → 축 비율을 달리해 비대칭 → 크레이터(오목한 바닥 + 솟은 림)를 깎아요.
 * 법선은 computeVertexNormals() 뒤, 같은 자리 꼭짓점끼리 반쯤만 고르게 해서 거친 각이 살아 있게 해요.
 */
function rockGeometry(THREE, { detail = 3, amp = 0.2, craters = [], axes = [1, 1, 1], seed = rand(0, 999) } = {}) {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position;
  const { fbm } = noise3(Math.floor(seed));
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let r = 1 + (fbm(v.x * 1.6 + 7, v.y * 1.6 + 3, v.z * 1.6 + 11, 5) - 0.5) * amp * 2;
    for (const c of craters) {
      const x = Math.acos(clamp(v.dot(c.d), -1, 1)) / c.rho; // 크레이터 중심에서 0, 가장자리에서 1
      if (x < 1) r -= c.depth * (1 - x * x); // 오목한 그릇
      r += c.depth * 0.38 * Math.exp(-(((x - 1) / 0.22) ** 2)); // 가장자리 살짝 솟은 림
    }
    pos.setXYZ(i, v.x * r * axes[0], v.y * r * axes[1], v.z * r * axes[2]);
  }
  geo.computeVertexNormals();
  // 같은 자리(이음매) 꼭짓점 법선을 모아 평균 → 면 법선과 7:3으로 섞어 '조각한 돌' 느낌
  const nor = geo.attributes.normal;
  const sum = new Map();
  const key = (i) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  for (let i = 0; i < pos.count; i++) {
    const k = key(i);
    const s = sum.get(k) ?? [0, 0, 0];
    s[0] += nor.getX(i); s[1] += nor.getY(i); s[2] += nor.getZ(i);
    sum.set(k, s);
  }
  const f = new THREE.Vector3(), sm = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const s = sum.get(key(i));
    sm.set(s[0], s[1], s[2]).normalize();
    f.fromBufferAttribute(nor, i);
    f.lerp(sm, 0.7).normalize();
    nor.setXYZ(i, f.x, f.y, f.z);
  }
  return geo;
}

/**
 * 암석 표면 그림 3장 (CanvasTexture): 알베도(현무암·콘드라이트 + 거친 입자 + 엄지자국 요철), 범프(미세 요철 + 크레이터 림), 발광(용암 균열).
 * 텍스처 좌표(u,v)를 구 위 방향으로 되돌려 3D 노이즈로 칠해서 이음매가 안 보여요.
 */
function rockMaps(THREE, tools, craters) {
  const W = 384, H = 192;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); return { c, g, img: g.createImageData(W, H) }; };
  const A = mk(), B = mk(), E = mk();
  const tone = (name) => tools.cssColor(cssVar(name)).slice(0, 3).map((x) => x * 255);
  const base = tone('--color-meteor-basalt'), lite = tone('--color-meteor-basalt-light'), deep = tone('--color-meteor-crater');
  const grain = tone('--color-meteor-grain'), lava = tone('--color-meteor-lava'), hot = tone('--color-meteor-ember-hot');
  const { n, fbm } = noise3(Math.floor(rand(0, 999)));
  // 엄지자국(regmaglypts): 대기 마찰로 녹아 팬 얕은 홈들
  const dimples = Array.from({ length: 46 }, () => { const rho = rand(0.06, 0.16); return { d: randomDir(THREE), k: 1 / (1 - Math.cos(rho)), cos: Math.cos(rho * 1.2) }; });
  const v = new THREE.Vector3();
  for (let j = 0; j < H; j++) {
    // three.js 다면체 uv 규칙: u = atan2(z, -x)/2π + .5, v = atan2(-y, √(x²+z²))/π + .5 (캔버스는 위아래가 뒤집혀 올라가요)
    const inc = ((1 - (j + 0.5) / H) - 0.5) * Math.PI;
    const ry = -Math.sin(inc), rr = Math.cos(inc);
    for (let i = 0; i < W; i++) {
      const az = (((i + 0.5) / W) - 0.5) * TAU;
      v.set(-Math.cos(az) * rr, ry, Math.sin(az) * rr);
      const px = v.x * 3 + 5, py = v.y * 3 + 9, pz = v.z * 3 + 13;
      const h = fbm(px, py, pz, 5);
      // 엄지자국과 크레이터: 바닥(0~1)과 테두리
      let dim = 0, rim = 0;
      for (const d of dimples) {
        const c = v.dot(d.d);
        if (c <= d.cos) continue;
        const q = (1 - c) * d.k; // 중심 0 → 가장자리 1
        if (q < 1) dim = Math.max(dim, 1 - q); else rim = Math.max(rim, 1 - (q - 1) * 3);
      }
      let bowl = 0, lip = 0;
      for (const c of craters) {
        const x = Math.acos(clamp(v.dot(c.d), -1, 1)) / c.rho;
        if (x < 1) bowl = Math.max(bowl, 1 - x * x);
        lip = Math.max(lip, Math.exp(-(((x - 1) / 0.12) ** 2)));
      }
      const fine = n(px * 9, py * 9, pz * 9), speck = Math.random();
      // 알베도
      const t = smooth(0.3, 0.75, h);
      const o = (j * W + i) * 4;
      for (let ch = 0; ch < 3; ch++) {
        let c = base[ch] + (lite[ch] - base[ch]) * t;
        c = c + (deep[ch] - c) * (dim * 0.55 + bowl * 0.5);
        c += (lite[ch] - c) * (rim * 0.25 + lip * 0.3);
        if (speck > 0.985) c += (grain[ch] - c) * 0.8; // 콘드룰 알갱이
        c += (fine - 0.5) * 34 + (Math.random() - 0.5) * 16; // 거친 입자
        A.img.data[o + ch] = clamp(c, 0, 255);
      }
      A.img.data[o + 3] = 255;
      // 범프 (밝을수록 높아요)
      const b = clamp(0.5 + (h - 0.5) * 0.7 + (fine - 0.5) * 0.22 - dim * 0.3 + rim * 0.12 - bowl * 0.35 + lip * 0.35 + (Math.random() - 0.5) * 0.06, 0, 1) * 255;
      B.img.data[o] = B.img.data[o + 1] = B.img.data[o + 2] = b; B.img.data[o + 3] = 255;
      // 용암 균열 (어블레이션 크랙): 굽이진 능선 무늬 두 겹 + 크레이터 바닥 틈
      const w1 = fbm(px * 0.8 + 21 + h * 0.6, py * 0.8 + 4, pz * 0.8 + 8, 4);
      const w2 = fbm(px * 2.1 + 2, py * 2.1 + 17 + h, pz * 2.1 + 6, 3);
      const crack = Math.max(1 - smooth(0, 0.016, Math.abs(w1 - 0.5)), (1 - smooth(0, 0.007, Math.abs(w2 - 0.5))) * 0.55,
        bowl > 0.5 ? (1 - smooth(0, 0.025, Math.abs(w2 - 0.5))) * bowl * 0.8 : 0);
      const glow = crack * (0.65 + fine * 0.5);
      const core = smooth(0.75, 1, crack);
      for (let ch = 0; ch < 3; ch++) E.img.data[o + ch] = clamp((lava[ch] + (hot[ch] - lava[ch]) * core) * glow, 0, 255);
      E.img.data[o + 3] = 255;
    }
  }
  const tex = (m, srgb) => {
    m.g.putImageData(m.img, 0, 0);
    const t = new THREE.CanvasTexture(m.c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  };
  return { map: tex(A, true), bumpMap: tex(B, false), emissiveMap: tex(E, true) };
}

/** 부드러운 빛 덩이 그림 (섬광·코어) */
function glowTexture(THREE, inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, inner); grad.addColorStop(0.3, outer); grad.addColorStop(1, 'transparent');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** 플라스마 보우쇼크: 진행 방향(+x)으로 눌린 활 모양 빛. 그림의 오른쪽이 앞이에요 */
function bowShockTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const core = cssVar('--color-meteor-plasma-core'), mid = cssVar('--color-meteor-plasma'), edge = cssVar('--color-meteor-plasma-edge');
  const glow = g.createRadialGradient(150, 128, 0, 140, 128, 118);
  glow.addColorStop(0, core); glow.addColorStop(0.25, mid); glow.addColorStop(0.6, edge); glow.addColorStop(1, 'transparent');
  g.globalAlpha = 0.55; g.fillStyle = glow; g.fillRect(0, 0, 256, 256);
  // 앞쪽 활꼴 충격면
  g.globalAlpha = 1;
  g.lineCap = 'round';
  g.globalAlpha = 0.6;
  for (const [w, col, blur] of [[34, edge, 40], [16, mid, 28], [6, core, 16]]) {
    g.shadowColor = col; g.shadowBlur = blur; g.strokeStyle = col; g.lineWidth = w;
    g.beginPath();
    for (let k = -1; k <= 1.0001; k += 0.05) { const y = 128 + k * 92, x = 176 - k * k * 78; if (k === -1) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
  }
  return new THREE.CanvasTexture(c);
}

/**
 * 셰이더 입자 풀 (THREE.Points): life 0→1 동안 색이 hot → warm → cool 로 바뀌고 크기·투명도가 변해요.
 * look: 'fire'(작아지며 사라짐) | 'smoke'(커지며 옅어짐) | 'ball'(화염구 → 잿빛 연기) | 'spark'(작고 밝음)
 */
function particlePool(THREE, n, { additive, hot, warm, cool, look, split = 0.35 }) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), life = new Float32Array(n).fill(2), seed = new Float32Array(n).map(() => Math.random());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const grow = { fire: 'mix(1.2, .2, aLife)', smoke: 'mix(.6, 2.6, aLife)', ball: 'mix(.7, 3.2, sqrt(aLife))', spark: 'mix(1., .35, aLife)' }[look];
  const fade = { fire: '(1. - vL)', smoke: 'sin(3.1416 * vL) * .6', ball: 'smoothstep(0., .06, vL) * (1. - smoothstep(.3, 1., vL)) * .9', spark: '(1. - vL * vL)' }[look];
  const sp = split.toFixed(2), rest = (1 - split).toFixed(2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uSize: { value: 1 }, uHot: { value: hot }, uWarm: { value: warm }, uCool: { value: cool } },
    vertexShader: `attribute float aLife, aSeed; uniform float uSize; varying float vL, vS;
void main(){ vL = aLife; vS = aSeed; vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_PointSize = aLife >= 1. ? 0. : uSize * ${grow} * (.7 + aSeed * .6) / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uHot, uWarm, uCool; varying float vL, vS;
void main(){ if (vL >= 1.) discard; vec2 q = gl_PointCoord - .5;
  float d = length(q) * 2.; float a = smoothstep(1., ${look === 'spark' ? '.0' : '.1'}, d);
  ${look === 'ball' || look === 'smoke' ? 'a *= .9 + .1 * sin(atan(q.y, q.x) * 3. + vS * 30.);' : ''}
  vec3 col = vL < ${sp} ? mix(uHot, uWarm, vL / ${sp}) : mix(uWarm, uCool, (vL - ${sp}) / ${rest});
  gl_FragColor = vec4(col, a * ${fade}); }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  const vel = new Float32Array(n * 3), span = new Float32Array(n);
  let next = 0;
  return {
    points, mat,
    emit(x, y, z, vx, vy, vz, sec) {
      const i = next; next = (next + 1) % n;
      pos.set([x, y, z], i * 3); vel.set([vx, vy, vz], i * 3); life[i] = 0; span[i] = sec;
    },
    /** g = 가속도 [x, y, z] (중력·부력), drag = 공기 저항, floor = 지면 높이 */
    step(dt, g, drag, floor = -Infinity) {
      const k = Math.exp(-drag * dt);
      for (let i = 0; i < n; i++) {
        if (life[i] >= 1) continue;
        life[i] = Math.min(1, life[i] + dt / span[i]);
        const o = i * 3;
        vel[o] += g[0] * dt; vel[o + 1] += g[1] * dt; vel[o + 2] += g[2] * dt;
        vel[o] *= k; vel[o + 1] *= k; vel[o + 2] *= k;
        pos[o] += vel[o] * dt; pos[o + 1] += vel[o + 1] * dt; pos[o + 2] += vel[o + 2] * dt;
        if (pos[o + 2] < floor) { pos[o + 2] = floor; vel[o + 2] *= -0.3; }
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    },
  };
}

/** 지면(종이) 위에 번지는 불빛: 운석 빛과 충돌 섬광이 주변 지형을 비추는 모습 (가산 혼합) */
function groundLight(THREE, tools) {
  const u = {
    uA: { value: new THREE.Vector4(0, 0, 1, 0) }, uB: { value: new THREE.Vector4(0, 0, 1, 0) }, // x, y, 높이, 세기
    uColA: { value: colorOf(THREE, tools, '--color-meteor-plasma') }, uColB: { value: colorOf(THREE, tools, '--color-meteor-ember') },
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec4 uA, uB; uniform vec3 uColA, uColB; varying vec2 vW;
float lit(vec4 L){ float d2 = dot(vW - L.xy, vW - L.xy) + L.z * L.z; return L.w * pow(L.z * L.z / d2, 1.5); }
void main(){ vec3 c = uColA * lit(uA) + uColB * lit(uB); float a = clamp(max(c.r, max(c.g, c.b)), 0., .85); gl_FragColor = vec4(c * a, a); }`,
  }));
  mesh.renderOrder = -2;
  mesh.frustumCulled = false;
  return { mesh, u };
}

/** 충돌 자리에 남는 붉게 달아오른 원형 크레이터 빛 (시간이 지나며 식어요) */
function craterGlow(THREE, tools) {
  const u = {
    uHeat: { value: 0 }, uOn: { value: 0 }, uSeed: { value: rand(0, 40) },
    uHot: { value: colorOf(THREE, tools, '--color-meteor-ember-hot') }, uWarm: { value: colorOf(THREE, tools, '--color-meteor-crater-hot') },
    uCool: { value: colorOf(THREE, tools, '--color-meteor-crater-cool') },
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float uHeat, uOn, uSeed; uniform vec3 uHot, uWarm, uCool; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ vec2 p = (vUv - .5) * 2.; float r = length(p), a = atan(p.y, p.x);
  float wob = (n(vec2(a * 3., uSeed)) - .5) * .12;
  float rim = exp(-pow((r - .34 - wob) / .1, 2.));
  float floorGlow = (1. - smoothstep(.0, .36, r)) * .35;
  float cracks = smoothstep(.75, .95, n(vec2(a * 9., r * 6.))) * (1. - smoothstep(.3, .95, r)) * .8;
  float glow = (rim + floorGlow + cracks) * (.75 + .25 * n(p * 8.));
  vec3 col = mix(uCool, uWarm, smoothstep(.0, .5, uHeat));
  col = mix(col, uHot, smoothstep(.6, 1., uHeat) * rim);
  float al = clamp(glow * uOn * (.25 + .75 * uHeat), 0., 1.);
  gl_FragColor = vec4(col * al, al); }`,
  }));
  mesh.frustumCulled = false;
  return { mesh, u };
}

/**
 * @param {{ target: () => { x: number, y: number }, radius: number, state: { at: number|null, onImpact: () => void } }} o
 * target(): 부딪힐 자리(화면 px). 글이 스크롤돼도 따라가요. radius: 구멍 반지름(px)
 */
export const meteorStrike = ({ target, radius, state }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 30, 0.55);
  const camDist = stage.camera.position.z;
  const FLY = 0.85; // 하늘에서 지면까지
  const C = (name) => colorOf(THREE, tools, name);

  // ── 운석 본체: 크레이터 6~7개 + 비대칭 축. 같은 표면 그림을 파편도 함께 써요
  const craters = makeCraters(THREE, 6 + Math.floor(Math.random() * 2));
  const axes = [rand(1.12, 1.3), rand(0.72, 0.86), rand(0.85, 1.0)];
  const rockGeo = rockGeometry(THREE, { detail: 3, amp: 0.27, craters, axes });
  const rockMat = new THREE.MeshStandardMaterial({
    ...rockMaps(THREE, tools, craters), roughness: 0.94, metalness: 0, bumpScale: 3,
    emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0.3,
  });
  const rock = new THREE.Mesh(rockGeo, rockMat);
  // 앞쪽을 감싸는 얇은 열기 껍질 (마찰열로 달아오른 표면 공기)
  const heatU = { uDir: { value: new THREE.Vector3(-1, -1, -0.4).normalize() }, uHot: { value: C('--color-meteor-plasma-core') },
    uWarm: { value: C('--color-meteor-plasma') }, uOn: { value: 0 } };
  const heat = new THREE.Mesh(rockGeo, new THREE.ShaderMaterial({
    uniforms: heatU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN, vV, vO; void main(){ vO = normal; vN = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position * 1.08, 1.);
  vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uDir, uHot, uWarm; uniform float uOn; varying vec3 vN, vV, vO;
void main(){ float front = clamp(dot(normalize(vO), uDir), 0., 1.); float rim = pow(1. - abs(dot(normalize(vN), vV)), 2.5);
  float a = rim * (.05 + pow(front, 3.) * .9) * uOn; gl_FragColor = vec4(mix(uWarm, uHot, front) * a, a); }`,
  }));
  const rockGroup = new THREE.Group();
  rockGroup.add(rock, heat);

  // ── 대기권 돌입광: 앞쪽 보우쇼크 스프라이트 + 운석 앞에서 따라가는 불빛(PointLight)
  const bow = new THREE.Sprite(new THREE.SpriteMaterial({ map: bowShockTexture(THREE), transparent: true,
    depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  const entryLight = new THREE.PointLight(C('--color-meteor-plasma'), 0, 0, 2);
  // 불꼬리: 머리에서 뒤로 길게 뻗는 화염 띠 (돌 뒤로 가려져요)
  const tailU = { uTime: { value: 0 }, uCore: { value: C('--color-meteor-plasma-core') },
    uMid: { value: C('--color-meteor-plasma') }, uEdge: { value: C('--color-meteor-plasma-edge') }, uOn: { value: 1 } };
  const tail = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: tailU, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float uTime, uOn; uniform vec3 uCore, uMid, uEdge; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){
  float t = 1. - vUv.x, y = (vUv.y - .5) * 2.;
  float nn = n(vec2(t * 7. - uTime * 9., y * 2.5)) * .6 + n(vec2(t * 15. - uTime * 14., y * 5.)) * .4;
  float w = mix(.85, .1, pow(t, .55)) * (.85 + nn * .4);
  float body = 1. - smoothstep(w * .3, w, abs(y + (nn - .5) * .35 * t));
  float core = 1. - smoothstep(0., w * .3, abs(y));
  float fade = (1. - smoothstep(.15, 1., t)) * smoothstep(0., .1, t);
  vec3 col = mix(uMid, uEdge, smoothstep(.1, .7, t));
  col = mix(col, uCore, core * (1. - smoothstep(.0, .35, t)));
  float a = body * fade * (.5 + nn * .6) * uOn;
  gl_FragColor = vec4(col * a, a);
}`,
  }));
  tail.frustumCulled = false;

  // ── 충돌: 섬광 빛 + 코어 글로우 + 크레이터 잔상 + 이중 충격파
  const impactLight = new THREE.PointLight(C('--color-meteor-ember-hot'), 0, 0, 2);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(THREE, cssVar('--color-meteor-flash'), cssVar('--color-meteor-ember-glow')),
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  const ground = groundLight(THREE, tools);
  const crater = craterGlow(THREE, tools);
  const ringGeo = new THREE.RingGeometry(0.78, 1.0, 48);
  const ringOf = (name) => new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
    color: C(name), transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  const ring1 = ringOf('--color-meteor-ember-hot'); // 1차 고속 충격파
  const ring2 = ringOf('--color-meteor-ember'); // 2차 광역 압력파

  // ── 입자: 꼬리 불(가산) + 꼬리 연기(보통, 짙은 회색) + 화염구·연기 기둥(백색 → 주황 → 검붉은 잿빛) + 불티
  const trailFire = particlePool(THREE, 420, { additive: true, hot: C('--color-meteor-ember-hot'), warm: C('--color-meteor-ember'), cool: C('--color-meteor-ash'), look: 'fire' });
  const trailSmoke = particlePool(THREE, 200, { additive: false, hot: C('--color-meteor-smoke'), warm: C('--color-meteor-smoke-dark'), cool: C('--color-meteor-smoke-dark'), look: 'smoke' });
  const ball = particlePool(THREE, 260, { additive: false, hot: C('--color-meteor-plasma-core'), warm: C('--color-meteor-ember'), cool: C('--color-meteor-ash-red'), look: 'ball', split: 0.22 });
  const column = particlePool(THREE, 140, { additive: false, hot: C('--color-meteor-ash-red'), warm: C('--color-meteor-smoke-dark'), cool: C('--color-meteor-smoke'), look: 'smoke' });
  const sparks = particlePool(THREE, 80, { additive: true, hot: C('--color-meteor-plasma-core'), warm: C('--color-meteor-ember-hot'), cool: C('--color-meteor-lava'), look: 'spark', split: 0.3 });

  // ── 3D 암석 파편: 낮은 디테일 변형 이십면체 14개, 본체와 같은 재질 (+ 지면 그림자)
  const shadowBase = softShadow(THREE);
  const chips = Array.from({ length: 14 }, () => {
    const m = new THREE.Mesh(rockGeometry(THREE, { detail: 1, amp: 0.3, axes: [rand(0.7, 1.3), rand(0.6, 1), rand(0.7, 1.2)] }), rockMat);
    m.scale.setScalar(1e-4); // 처음부터 장면에 둬서 셰이더를 미리 준비 (부딪히는 순간 멈칫하지 않게)
    const shadow = shadowBase.clone();
    shadow.material = shadowBase.material.clone();
    shadow.visible = false;
    return { m, shadow, v: new THREE.Vector3(), w: new THREE.Vector3(rand(-14, 14), rand(-14, 14), rand(-14, 14)), s: rand(0.12, 0.3), bounces: 0, rest: -1, live: false };
  });

  stage.scene.add(ground.mesh, crater.mesh, ring1, ring2, ...chips.map((c) => c.shadow), trailSmoke.points, column.points, tail, rockGroup,
    trailFire.points, ball.points, sparks.points, bow, core, entryLight, impactLight, ...chips.map((c) => c.m));

  const spin = new THREE.Vector3(rand(1.5, 3.5), rand(-3.5, -1.2), rand(0.8, 2.6)); // X/Y/Z 불규칙 자전
  let impacted = false, done = false, lastT = -1, emitAcc = 0, frames = 0, trauma = 0;
  const prev = new THREE.Vector3(), dirW = new THREE.Vector3(), inv = new THREE.Quaternion();
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => done,
    update(t0, dt0, w, h, k, view) {
      // 시계는 첫 그림(셰이더 준비)이 끝난 다음부터: 느린 기기에서도 날아오는 모습을 건너뛰지 않게
      if (frames++ < 2) state.at = performance.now();
      const now = (performance.now() - state.at) / 1000;
      const dt = lastT < 0 ? 0 : Math.min(0.05, now - lastT); // 프레임과 무관한 물리 (dt 기반)
      lastT = now;
      const tp = target();
      const P = stage.place(view, { left: tp.x - radius, top: tp.y - radius, width: radius * 2, height: radius * 2 });
      const R = P.w / 2; // 구멍 반지름 (세계 단위)
      const size = R * 0.95; // 운석 반지름
      const floorZ = 0.15 * R; // 지면 높이
      const half = view.width / view.height;
      ground.mesh.scale.set(half * 2.4, 2.4, 1);
      trailFire.mat.uniforms.uSize.value = view.height * R * 0.9;
      trailSmoke.mat.uniforms.uSize.value = view.height * R * 1.5;
      ball.mat.uniforms.uSize.value = view.height * R * 1.5;
      column.mat.uniforms.uSize.value = view.height * R * 2.1;
      sparks.mat.uniforms.uSize.value = view.height * R * 0.28;

      // ── 낙하: 화면 위 대각선 바깥 + 카메라 쪽에서 → 목표 지점, 점점 빨라지며
      const u = clamp(now / FLY, 0, 1);
      const e = u * u * u * 0.35 + u * u * 0.35 + u * 0.3;
      const sx = half + R * 2.5, sy = 1 + R * 2.5, sz = 0.6;
      const x = sx + (P.x - sx) * e, y = sy + (P.y - sy) * e, z = sz * (1 - e) + size * 0.4;
      if (!impacted) {
        rockGroup.visible = true;
        rockGroup.position.set(x, y, z);
        rockGroup.scale.setScalar(size * (1 + (1 - e) * 0.25));
        rockGroup.rotation.set(now * spin.x, now * spin.y, now * spin.z);
        dirW.set(P.x - sx, P.y - sy, -sz).normalize();
        inv.copy(rockGroup.quaternion).invert();
        heatU.uDir.value.copy(dirW).applyQuaternion(inv);
        // 대기 마찰열: 내려올수록 균열이 더 밝게 타올라요
        const heatK = 0.25 + e * e;
        rockMat.emissiveIntensity = 0.3 + 1.7 * e * e;
        heatU.uOn.value = heatK;
        tailU.uTime.value = now;
        const flick = 1 + Math.sin(now * 53) * 0.06 + Math.sin(now * 31) * 0.05;
        const ang = Math.atan2(dirW.y, dirW.x);
        // 보우쇼크: 진행 방향 앞에 눌린 빛
        bow.position.set(x + dirW.x * size * 0.55, y + dirW.y * size * 0.55, z + size * 0.6);
        bow.material.rotation = ang;
        bow.material.opacity = clamp(0.25 + heatK * 0.55, 0, 1);
        bow.scale.set(size * 3.2 * flick, size * 3.2 * flick, 1);
        // 따라가는 불빛: 운석 앞면 능선과 주변 지면을 실시간으로 비춰요
        entryLight.position.set(x + dirW.x * size * 1.3, y + dirW.y * size * 1.3, z + size * 0.9);
        entryLight.intensity = 9 * size * size * heatK * flick;
        ground.u.uA.value.set(x, y, Math.max(z, size), 0.9 * heatK * flick);
        // 불꼬리 띠
        const L = size * (7 + e * 4), Wd = size * 2.6;
        tail.position.set(x - Math.cos(ang) * L * 0.5 + dirW.x * size * 0.4, y - Math.sin(ang) * L * 0.5 + dirW.y * size * 0.4, z - size * 0.2);
        tail.rotation.set(0, 0, ang);
        tail.scale.set(L, Wd, 1);
        // 꼬리 입자: 화염(가산) + 짙은 회색 연기(보통)
        if (dt > 0) {
          emitAcc += dt * 300;
          const dir = new THREE.Vector3(x, y, z).sub(prev);
          while (emitAcc >= 1) {
            emitAcc -= 1;
            const f = Math.random();
            const bx = x - dir.x * f - dirW.x * size * 0.7, by = y - dir.y * f - dirW.y * size * 0.7, bz = z - dir.z * f - size * 0.3;
            trailFire.emit(bx + rand(-1, 1) * size * 0.4, by + rand(-1, 1) * size * 0.4, bz, rand(-0.6, 0.6) * size, rand(-0.6, 0.6) * size, 0, rand(0.25, 0.55));
            if (Math.random() < 0.22) trailSmoke.emit(bx - dirW.x * size, by - dirW.y * size, bz - size * 0.3, rand(-0.3, 0.3) * size, rand(0, 0.5) * size, 0, rand(0.9, 1.6));
          }
        }
        prev.set(x, y, z);
        if (u >= 1) {
          impacted = true;
          rockGroup.visible = false; bow.visible = false; tail.visible = false;
          entryLight.intensity = 0; ground.u.uA.value.w = 0;
          trauma = 1;
          state.onImpact();
          // 화염구: 바닥에서 솟구치는 덩어리
          for (let i = 0; i < 120; i++) {
            const a = rand(0, TAU), sp = rand(0.4, 2.6) * R;
            ball.emit(P.x + Math.cos(a) * R * 0.3, P.y + Math.sin(a) * R * 0.3, floorZ, Math.cos(a) * sp, Math.sin(a) * sp, rand(1.5, 4.5) * R, rand(0.7, 1.2));
          }
          // 불티: 위쪽 원뿔 방향으로 강하게
          for (let i = 0; i < 64; i++) {
            const a = rand(0, TAU), el = rand(0.95, 1.45), sp = rand(7, 15) * R;
            sparks.emit(P.x, P.y, floorZ, Math.cos(a) * Math.cos(el) * sp, Math.sin(a) * Math.cos(el) * sp, Math.sin(el) * sp, rand(0.5, 1.1));
          }
          // 사방으로 흩어지는 낮은 불
          for (let i = 0; i < 90; i++) {
            const a = rand(0, TAU), sp = rand(1.5, 5) * R;
            trailFire.emit(P.x, P.y, floorZ, Math.cos(a) * sp, Math.sin(a) * sp, rand(0.2, 1.5) * R, rand(0.3, 0.7));
          }
          // 암석 파편: 사방 포물선
          for (const c of chips) {
            const a = rand(0, TAU), hs = rand(2.5, 6) * R;
            c.live = true; c.bounces = 0; c.rest = -1;
            c.m.position.set(P.x + Math.cos(a) * R * 0.3, P.y + Math.sin(a) * R * 0.3, floorZ + R * 0.3);
            c.v.set(Math.cos(a) * hs, Math.sin(a) * hs, rand(6, 12) * R);
            c.shadow.visible = true;
          }
        }
      }

      const ti = now - FLY; // 부딪힌 뒤 흐른 시간
      if (impacted) {
        // 1) 섬광 빛과 코어 글로우: 번쩍 → 빠르게 감쇠
        const flash = Math.exp(-ti / 0.13);
        impactLight.position.set(P.x, P.y, R * 1.6);
        impactLight.intensity = 90 * R * R * flash;
        ground.u.uB.value.set(P.x, P.y, R * 1.6, 2.2 * flash);
        core.position.set(P.x, P.y, floorZ + R * 0.4);
        core.material.opacity = clamp(1.2 * Math.exp(-ti / 0.18), 0, 1);
        core.scale.setScalar(R * (3 + easeOut(clamp(ti / 0.3, 0, 1)) * 5));
        // 3) 달아오른 크레이터 잔상: 서서히 식어요
        crater.mesh.position.set(P.x, P.y, 0.001);
        crater.mesh.scale.setScalar(R * 3.2);
        crater.u.uOn.value = clamp(ti / 0.08, 0, 1) * (1 - smooth(2.6, 3.8, ti));
        crater.u.uHeat.value = Math.exp(-ti / 1.1);
        // 이중 충격파 (ease-out 1-(1-t)^3)
        const t1 = clamp(ti / 0.5, 0, 1), t2 = clamp((ti - 0.06) / 1.25, 0, 1);
        ring1.position.set(P.x, P.y, 0.002);
        ring1.scale.setScalar(R * (1 + easeOut(t1) * 6.5));
        ring1.material.opacity = 0.95 * (1 - t1) ** 1.6;
        ring2.position.set(P.x, P.y, 0.002);
        ring2.scale.setScalar(R * (1.2 + easeOut(t2) * 12));
        ring2.material.opacity = ti < 0.06 ? 0 : 0.6 * (1 - t2) ** 2;
        // 4) 연기 기둥: 화염구 뒤로 한동안 피어올라요
        if (ti < 0.7 && dt > 0) {
          const nCol = Math.round(dt * 60 + Math.random() * 0.5);
          for (let i = 0; i < nCol; i++) {
            const a = rand(0, TAU), rr = rand(0, R * 0.6);
            column.emit(P.x + Math.cos(a) * rr, P.y + Math.sin(a) * rr, floorZ + R * 0.4, Math.cos(a) * R * 0.4, Math.sin(a) * R * 0.4 + R * 0.5, rand(2, 4) * R, rand(1.2, 2));
          }
          if (Math.random() < dt * 40) {
            const a = rand(0, TAU);
            ball.emit(P.x, P.y, floorZ + R * 0.3, Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, rand(2, 4) * R, rand(0.7, 1.2));
          }
        }
        // 파편: 중력 + 고속 회전 + 지면에서 탄성 감쇠로 한두 번 튀고 → 식으며 사라짐
        rockMat.emissiveIntensity = 0.12 + 2.4 * Math.exp(-ti / 0.8);
        for (const c of chips) {
          if (!c.live) continue;
          const rad = c.s * R;
          if (c.rest < 0) {
            c.v.z -= 16 * R * dt;
            c.m.position.addScaledVector(c.v, dt);
            if (c.m.position.z < floorZ + rad * 0.5 && c.v.z < 0) {
              c.m.position.z = floorZ + rad * 0.5;
              c.bounces++;
              c.v.z = -c.v.z * 0.42; c.v.x *= 0.62; c.v.y *= 0.62; c.w.multiplyScalar(0.6);
              if (c.bounces >= 2 || c.v.z < 1.2 * R) { c.rest = ti; c.v.set(0, 0, 0); }
            }
            c.m.rotation.x += c.w.x * dt; c.m.rotation.y += c.w.y * dt; c.m.rotation.z += c.w.z * dt;
          }
          const gone = c.rest < 0 ? 1 : 1 - smooth(0.25, 0.75, ti - c.rest);
          const life = gone * (1 - smooth(2.8, 3.3, ti));
          c.m.scale.setScalar(Math.max(1e-4, rad * life));
          // 그림자: 높을수록 크고 옅게
          const hgt = Math.max(0, c.m.position.z - floorZ);
          c.shadow.position.set(c.m.position.x + hgt * 0.25, c.m.position.y - hgt * 0.35, 0.0005);
          c.shadow.scale.setScalar(rad * (2.6 + hgt / R * 0.8));
          c.shadow.material.opacity = 0.55 * life / (1 + hgt / R * 0.9);
          if (life <= 0) { c.live = false; c.m.scale.setScalar(1e-4); c.shadow.visible = false; }
        }
        // 2) 카메라 쉐이크: 트라우마² 크기로 흔들리고 빠르게 잦아들어요
        trauma = Math.max(0, trauma - dt * 1.7);
        const sh = trauma * trauma;
        stage.camera.position.set(
          sh * R * 0.6 * (Math.sin(now * 61) * 0.6 + Math.sin(now * 113 + 1.3) * 0.4),
          sh * R * 0.6 * (Math.sin(now * 71 + 2.1) * 0.6 + Math.sin(now * 97 + 0.4) * 0.4),
          camDist);
        stage.camera.rotation.z = sh * 0.035 * Math.sin(now * 53 + 0.7);
      }
      trailFire.step(dt, [0, 0, impacted ? -6 * R : 0], 1.4);
      trailSmoke.step(dt, [0, 0.5 * R, 0.3 * R], 0.9);
      ball.step(dt, [0, 0.8 * R, 1.6 * R], 2.2, floorZ);
      column.step(dt, [0, 0.7 * R, 1.0 * R], 1.1, floorZ);
      sparks.step(dt, [0, 0, -20 * R], 0.6);
      done = impacted && ti > 3.8;
    },
  };
};

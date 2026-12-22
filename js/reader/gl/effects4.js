// 화면 효과 1묶음: 먹물·물결·노이즈(지지직)·되감기를 three.js로 다시 그려요.
// - 물결·노이즈·되감기: 지금 화면에 보이는 본문을 그림으로 떠서(snapPage) 셰이더가 진짜로 휘고 밀고 찢어요.
//   그림은 불투명이라 아래 진짜 본문은 그대로 두고 덮기만 해요 (끝나면 덮개만 사라져요).
// - 먹물: 물에 먹이 떨어진 듯 가장자리가 갈래갈래 번지며 화면을 덮었다가, 옅은 곳부터 걷혀요.
// - 셰이더는 미리 곱한 알파(rgb*a, a)로 내보내요. 색은 모두 tokens.css 변수에서 읽어요.
import { vec4u, pick } from './effects.js?v=2';
import { overlay, envelope } from './effects2.js?v=6';
import { paintDom } from './paper3d.js?v=fxs2';

const visible = (c) => Boolean(c) && c !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(c);
/** 본문 뒤에 실제로 보이는 바탕색 (본문 → 바깥으로 올라가며 처음 보이는 배경색) */
function backdropColor(node) {
  for (let n = node; n; n = n.parentElement) {
    const bg = getComputedStyle(n).backgroundColor;
    if (visible(bg)) return bg;
  }
  return getComputedStyle(document.body).getPropertyValue('--color-bg').trim() || 'white';
}

/**
 * 지금 화면에 보이는 본문을 그림으로 떠요. 못 뜨면(다른 곳 사진으로 그림이 더럽혀짐 등) null → 원래 CSS 효과.
 * clipEl: 작가 편집기의 미리보기 칸처럼 그 안에서만 보여야 할 때.
 * @returns {{ canvas: HTMLCanvasElement, paper: string, box: { isConnected: boolean, getBoundingClientRect(): { left: number, top: number, width: number, height: number } } } | null}
 */
export function snapPage(stage, clipEl = null) {
  const page = stage?.querySelector?.('.page') ?? stage;
  if (!page?.getBoundingClientRect) return null;
  const pr = page.getBoundingClientRect();
  const clip = clipEl?.getBoundingClientRect?.() ?? { left: 0, top: 0, width: innerWidth, height: innerHeight };
  let top = Math.max(pr.top, clip.top, 0);
  // 위 막대(제목 줄)가 본문 위에 떠 있으면 그 아래부터 (막대는 그대로 보여요)
  if (!clipEl) for (const bar of document.querySelectorAll('.topbar')) {
    const r = bar.getBoundingClientRect();
    if (r.height && r.bottom > top && r.top <= top + 1) top = r.bottom;
  }
  const left = Math.max(pr.left, clip.left, 0);
  const right = Math.min(pr.right, clip.left + clip.width, innerWidth);
  const bottom = Math.min(pr.bottom, clip.top + clip.height, innerHeight);
  if (right - left < 40 || bottom - top < 40) return null;
  const view = { left, top, width: right - left, height: bottom - top };
  const paper = backdropColor(page);
  let canvas;
  try {
    canvas = paintDom(page, { view, paper, grain: false, pseudo: true, scale: Math.min(1.5, Math.max(1, globalThis.devicePixelRatio || 1)) });
    canvas.getContext('2d').getImageData(0, 0, 1, 1); // 다른 곳 사진으로 더럽혀졌으면 여기서 막혀요
  } catch { return null; }
  const y0 = pr.top;
  // 읽는 사이 화면이 밀리면 그림도 같이 따라가요
  const box = {
    get isConnected() { return page.isConnected; },
    clipRect: () => /** @type {any} */ (clipEl)?.clipRect?.() ?? null,
    getBoundingClientRect() { const dy = page.getBoundingClientRect().top - y0; return { left, top: top + dy, width: view.width, height: view.height }; },
  };
  return { canvas, paper, box };
}

/** 떠 온 본문 그림 + 바탕색 uniform */
function pageUniforms(THREE, tools, snap) {
  const tex = tools.textureFromCanvas(snap.canvas);
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  tex.wrapS = THREE.ClampToEdgeWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
  return { uTex: { value: tex }, uBg: vec4u(THREE, tools.cssColor(snap.paper, [1, 1, 1, 1])) };
}
const PAGE = `uniform sampler2D uTex; uniform vec4 uBg;
vec3 pageAt(vec2 uv){ vec4 c = texture2D(uTex, clamp(uv, 0., 1.)); return mix(uBg.rgb, c.rgb, c.a); }
float edgeMask(vec2 uv, float w){ vec2 e = min(uv, 1. - uv); return smoothstep(0., w, min(e.x, e.y)); }`;

/* ───────── 물결 — 본문이 물속에 잠긴 듯 굴절되어 일렁이고, 물빛 무늬가 지나가요 ───────── */
export const waterRipple = (snap, { strength = 1 } = {}) => (THREE, tools) => {
  const drop = [0.35 + Math.random() * 0.3, 0.4 + Math.random() * 0.25];
  return overlay(THREE, {
    ...pageUniforms(THREE, tools, snap),
    uDrop: { value: new THREE.Vector2(drop[0], drop[1]) },
    uAmp: { value: 0 },
    uWater: vec4u(THREE, tools.tokenColor('--color-gl-water', [0.55, 0.75, 0.9, 0.14])),
    uCaustic: vec4u(THREE, tools.tokenColor('--color-gl-caustic', [1, 1, 1, 0.22])),
  }, `${PAGE}
uniform vec2 uDrop; uniform float uAmp; uniform vec4 uWater, uCaustic;
// 물 높이: 떨어진 자리에서 퍼지는 동심원 + 천천히 흐르는 잔물결
float height(vec2 uv){
  vec2 q = (uv - uDrop) * vec2(uAsp, 1.);
  float r = length(q);
  float front = uT * .55;
  float ring = sin(r * 38. - uT * 9.) * exp(-r * 3.) * smoothstep(front + .02, front - .25, r) * smoothstep(0., .08, r);
  vec2 p = uv * vec2(uAsp, 1.) * 5.;
  float swell = sin(p.x * 1.3 + p.y * .7 + uT * 2.6) * .5 + sin(p.y * 1.9 - p.x * .4 - uT * 2.1) * .35;
  swell += (fbm(p * .8 + vec2(uT * .35, -uT * .25)) - .5) * 1.2;
  return ring * .9 + swell * .45;
}
void main(){
  vec2 e = vec2(1.5 / uRes.x, 1.5 / uRes.y);
  float h0 = height(vUv);
  vec2 grad = vec2(height(vUv + vec2(e.x, 0.)) - h0, height(vUv + vec2(0., e.y)) - h0) / e;
  // 굴절: 기울어진 물 표면만큼 아래 글씨가 밀려 보여요 (가장자리는 덜 휘어 경계가 안 보이게)
  vec2 off = grad * .0006 * uAmp * edgeMask(vUv, .05);
  vec3 col = vec3(pageAt(vUv + off * vec2(1.06, 1.)).r, pageAt(vUv + off).g, pageAt(vUv + off * vec2(.94, 1.)).b);
  // 물빛과 바닥의 빛 그물 (물결이 모이는 곳이 밝아요)
  float lap = clamp(length(grad) * .03, 0., 1.);
  float caustic = pow(lap, 2.2) * uCaustic.a * uAmp;
  col = mix(col, uWater.rgb, uWater.a * uAmp);
  col += uCaustic.rgb * caustic;
  float a = uEnv;
  gl_FragColor = vec4(col * a, a);
}`, (u, k) => {
    u.uEnv.value = envelope(k, 0.06, 0.94);
    u.uAmp.value = strength * Math.sin(Math.PI * Math.min(1, Math.max(0, (k - 0.04) / 0.9)));
  });
};

/* ───────── 노이즈(지지직) — 화면이 가로로 찢겨 흔들리고, 눈보라 잡음과 주사선이 덮였다 걷혀요 ───────── */
export const tvStatic = (snap, { strength = 1 } = {}) => (THREE, tools) => overlay(THREE, {
  ...pageUniforms(THREE, tools, snap),
  uSnow: { value: 0 },
  uNoise: vec4u(THREE, tools.tokenColor('--color-gl-static', [0.82, 0.84, 0.86, 1])),
  uDarkN: vec4u(THREE, tools.tokenColor('--color-gl-static-dark', [0.12, 0.12, 0.14, 1])),
  uG1: vec4u(THREE, tools.tokenColor('--color-gl-glitch-1', [1, 0.24, 0.35, 0.5])),
  uG2: vec4u(THREE, tools.tokenColor('--color-gl-glitch-2', [0.24, 0.86, 1, 0.5])),
}, `${PAGE}
uniform float uSnow; uniform vec4 uNoise, uDarkN, uG1, uG2;
void main(){
  vec2 px = vUv * uRes;
  float frame = floor(uT * 30.);
  // 수평 동기가 풀린 줄: 띠마다 가로로 밀리고, 아래로 흐르는 굵은 띠에서 크게 찢겨요
  float band = floor(px.y / (4. + 26. * h21(vec2(floor(px.y / 60.), frame))));
  float jitter = (h21(vec2(band, frame)) - .5) * .025 * step(.55, h21(vec2(band, frame + 11.))) * uSnow;
  float rollY = fract(uT * .9);
  float roll = exp(-pow((vUv.y - rollY) * 9., 2.));
  jitter += sin(vUv.y * 40. + uT * 30.) * .02 * roll * uSnow;
  float sh = .006 * uSnow;
  vec2 uv = vec2(vUv.x + jitter, vUv.y + (h21(vec2(frame, 3.)) - .5) * .01 * uSnow);
  vec3 col = vec3(pageAt(uv + vec2(sh, 0.)).r, pageAt(uv).g, pageAt(uv - vec2(sh, 0.)).b);
  // 눈보라: 화소마다 반짝이는 흰·검은 점
  float n = h21(floor(px / 1.5) + frame * 13.7);
  vec3 snow = mix(uDarkN.rgb, uNoise.rgb, n);
  float cover = clamp(uSnow * (.32 + .3 * roll) + step(.985, h21(vec2(band, frame + 7.))) * uSnow * .3, 0., .8);
  col = mix(col, snow, cover);
  // 주사선과 화면 밝기 떨림
  col *= 1. - .18 * uSnow * (.5 + .5 * sin(px.y * 3.14159 / 1.5));
  col *= 1. + (h21(vec2(frame, 9.)) - .5) * .2 * uSnow;
  // 찢긴 줄 끝의 빨강·파랑 번짐
  float thin = step(fract(px.y / 3.), .34);
  float tear = step(.95, h21(vec2(band, frame + 2.))) * thin * uSnow;
  col = mix(col, (h21(vec2(band, 4.)) > .5 ? uG1 : uG2).rgb, tear * .45);
  float a = uEnv;
  gl_FragColor = vec4(col * a, a);
}`, (u, k) => {
  u.uEnv.value = envelope(k, 0.05, 0.92);
  u.uSnow.value = strength * Math.min(1, k / 0.18) * Math.min(1, (1 - k) / 0.35);
});

/* ───────── 되감기 — 비디오테이프를 되감듯 본문이 위아래로 감겨 돌고, 아래쪽이 찢기며 색이 번져요 ───────── */
export const tapeRewind = (snap, { strength = 1 } = {}) => (THREE, tools) => overlay(THREE, {
  ...pageUniforms(THREE, tools, snap),
  uRoll: { value: 0 }, uPow: { value: 0 },
  uTape: vec4u(THREE, tools.tokenColor('--color-gl-tape', [1, 0.86, 0.66, 0.22])),
  uHold: vec4u(THREE, tools.tokenColor('--color-gl-dark', [0.02, 0.02, 0.04, 0.8])),
  uNoise: vec4u(THREE, tools.tokenColor('--color-gl-static', [0.82, 0.84, 0.86, 1])),
  uOsd: vec4u(THREE, tools.tokenColor('--color-gl-osd', [1, 1, 1, 0.9])),
  uG1: vec4u(THREE, tools.tokenColor('--color-gl-glitch-1', [1, 0.24, 0.35, 0.5])),
  uG2: vec4u(THREE, tools.tokenColor('--color-gl-glitch-2', [0.24, 0.86, 1, 0.5])),
}, `${PAGE}
uniform float uRoll, uPow; uniform vec4 uTape, uHold, uNoise, uOsd, uG1, uG2;
float tri(vec2 p, vec2 o, float s){ // 왼쪽을 가리키는 삼각형
  vec2 q = (p - o) / s;
  return step(0., q.x) * step(q.x, 1.) * step(abs(q.y) * 2., q.x);
}
void main(){
  vec2 px = vUv * uRes;
  float frame = floor(uT * 30.);
  // 테이프가 감기며 화면이 아래로 흘러요 (끝나면 정확히 제자리)
  float y = vUv.y + uRoll;
  float seam = fract(y);
  // 아래쪽 추적 잡음 띠: 줄마다 크게 밀려요
  float line = floor(px.y / 2.);
  float track = smoothstep(.22, 0., vUv.y) * uPow;
  float wob = sin(vUv.y * 9. + uT * 14.) * .006 * uPow;
  float shove = (h21(vec2(line, frame)) - .5) * .18 * track + wob;
  vec2 uv = vec2(vUv.x + shove, seam);
  float sh = .008 * uPow;
  vec3 col = vec3(pageAt(uv + vec2(sh, 0.)).r, pageAt(uv).g, pageAt(uv - vec2(sh * 1.4, 0.)).b);
  // 바랜 테이프 색
  float grey = dot(col, vec3(.299, .587, .114));
  col = mix(col, grey * uTape.rgb * 1.1, uTape.a * 1.5 * uPow);
  // 화면이 이어 붙은 자리의 검은 띠 (수직 동기 띠)
  float bar = smoothstep(.0, .025, seam) * smoothstep(1., .975, seam);
  col = mix(uHold.rgb, col, mix(1., bar, step(.001, uPow)));
  // 추적 띠의 흰 줄과 눈보라
  float streak = step(.82, h21(vec2(line, frame + 5.))) * track;
  col = mix(col, uNoise.rgb, streak * .7);
  float hl = step(.996, h21(vec2(line, frame))) * uPow;
  col = mix(col, (h21(vec2(line, 1.)) > .5 ? uG1 : uG2).rgb, hl * .6);
  // 오른쪽 위 되감기 표시 (◀◀), 반 박자로 깜빡여요
  vec2 o = vec2(uRes.x - 64., uRes.y - 40.);
  float osd = max(tri(px, o, 20.), tri(px, o + vec2(18., 0.), 20.)) * step(.35, fract(uT * 1.6)) * uPow;
  col = mix(col, uOsd.rgb, osd * uOsd.a);
  float a = uEnv;
  gl_FragColor = vec4(col * a, a);
}`, (u, k) => {
  u.uEnv.value = envelope(k, 0.05, 0.94);
  // 천천히 감기 시작 → 빠르게 → 천천히 멈춤. 모두 3바퀴라 끝나면 제자리
  const m = Math.min(1, Math.max(0, (k - 0.08) / 0.8));
  u.uRoll.value = 3 * m * m * (3 - 2 * m);
  u.uPow.value = strength * Math.min(1, k / 0.1) * Math.min(1, (1 - k) / 0.12);
});

/* ───────── 먹물 — 물에 먹이 떨어진 듯 갈래갈래 번져 화면을 덮었다가, 옅은 곳부터 걷혀요 ───────── */
export const inkBloom = (look = {}) => (THREE, tools) => {
  const seed = Math.random() * 50;
  return overlay(THREE, {
    uInk: vec4u(THREE, pick(tools, '--color-gl-ink', look.color, [0.04, 0.04, 0.08, 0.96])),
    uInk2: vec4u(THREE, tools.tokenColor('--color-gl-ink-2', [0.16, 0.15, 0.24, 1])),
    uSeed: { value: seed }, uR: { value: 0 }, uClear: { value: 0 },
  }, `uniform vec4 uInk, uInk2; uniform float uSeed, uR, uClear;
void main(){
  vec2 p = (vUv - .5) * vec2(uAsp, 1.);
  // 물결에 밀리는 가장자리: 두 번 비튼 잡음으로 갈래가 생겨요
  vec2 w = vec2(fbm(p * 2.2 + uSeed + uT * .25), fbm(p * 2.2 - uSeed + 3.1 - uT * .2));
  vec2 q = p + (w - .5) * .55;
  float tendril = fbm(q * 5. + uSeed) - .5;
  float r = length(q) + tendril * .22;
  // 떨어진 방울 몇 개도 따로 번져요
  float sat = 1e3;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 c = vec2(h21(vec2(fi, uSeed)) - .5, h21(vec2(uSeed, fi)) - .5) * vec2(uAsp, 1.) * .9;
    sat = min(sat, length(q - c) + tendril * .15 - .35 * smoothstep(.1 + fi * .06, .55 + fi * .06, uR / 1.6));
  }
  float d = min(r - uR, sat);
  float edge = 1. - smoothstep(-.02, .05, d);
  // 안쪽 농담: 진한 심과 옅은 결, 가장자리는 더 진하게 고여요
  float grain = fbm(q * 9. - uT * .4 + uSeed);
  float rim = exp(-pow(d * 18., 2.)) * .35;
  vec3 col = mix(uInk2.rgb, uInk.rgb, clamp(.72 + (grain - .5) * .9 + rim, 0., 1.));
  // 걷힐 때: 옅은 결부터 구멍이 나며 사라져요
  float hold = smoothstep(uClear - .1, uClear + .05, grain + rim);
  float a = edge * hold * min(1., uInk.a + rim);
  gl_FragColor = vec4(col * a, a);
}`, (u, k) => {
    const g = Math.min(1, k / 0.5);
    u.uR.value = 1.7 * Math.pow(g, 1.6);
    u.uClear.value = Math.max(0, (k - 0.66) / 0.34) * 1.25;
  });
};

/* ───────── 2묶음 ───────── */

/* ───────── 어지러움 — 본문이 겹쳐 보이며 빙글 기울고, 가장자리가 어두워져요 ───────── */
export const dizzySway = (snap, { strength = 1 } = {}) => (THREE, tools) => overlay(THREE, {
  ...pageUniforms(THREE, tools, snap),
  uAmp: { value: 0 },
  uVig: vec4u(THREE, tools.tokenColor('--color-gl-dark', [0.02, 0.02, 0.04, 0.8])),
}, `${PAGE}
uniform float uAmp; uniform vec4 uVig;
vec2 spin(vec2 uv, float a){
  vec2 p = (uv - .5) * vec2(uAsp, 1.);
  float r = length(p);
  a *= 1. + r * 1.6; // 바깥일수록 더 돌아 소용돌이처럼
  p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
  return p / vec2(uAsp, 1.) + .5;
}
void main(){
  float a = sin(uT * 2.3) * .035 * uAmp;
  vec2 uv = spin(vUv, a);
  uv += vec2(sin(vUv.y * 7. + uT * 3.1), cos(vUv.x * 6. + uT * 2.7)) * .004 * uAmp * edgeMask(vUv, .08);
  // 겹쳐 보임: 옆으로 비껴 난 두 번째 상이 흔들리며 다가왔다 멀어져요
  vec2 d = vec2(cos(uT * 1.7), sin(uT * 1.3)) * vec2(.022, .008) * uAmp;
  vec3 col = vec3(0.);
  for (int i = 0; i < 5; i++) {
    float f = float(i) / 4. - .5;
    col += pageAt(uv + d * f * .35) * .2; // 살짝 흐리게
  }
  vec3 ghost = vec3(pageAt(spin(vUv + d, -a * .6) + vec2(.003, 0.)).r, pageAt(spin(vUv + d, -a * .6)).g, pageAt(spin(vUv + d, -a * .6) - vec2(.003, 0.)).b);
  col = mix(col, ghost, .38 * uAmp);
  // 시야 가장자리가 어두워지며 좁아져요
  vec2 c = (vUv - .5) * vec2(uAsp, 1.);
  float vig = smoothstep(.35, .95, length(c) / max(uAsp, 1.) * 1.4) * uVig.a * .75 * uAmp;
  col = mix(col, uVig.rgb, vig);
  float al = uEnv;
  gl_FragColor = vec4(col * al, al);
}`, (u, k) => {
  u.uEnv.value = envelope(k, 0.06, 0.94);
  u.uAmp.value = strength * Math.sin(Math.PI * Math.min(1, Math.max(0, (k - 0.03) / 0.94)));
});

/* ───────── 사이렌 — 위에서 도는 경광등의 빨강·파랑 빛줄기가 화면을 번갈아 훑어요 (번쩍이지 않고 부드럽게) ───────── */
export const sirenSweep = (look = {}) => (THREE, tools) => overlay(THREE, {
  uRed: vec4u(THREE, pick(tools, '--color-gl-siren-red', look.color, [1, 0.12, 0.16, 0.55])),
  uBlue: vec4u(THREE, tools.tokenColor('--color-gl-siren-blue', [0.15, 0.35, 1, 0.55])),
  uNight: vec4u(THREE, tools.tokenColor('--color-gl-night', [0.02, 0.03, 0.08, 0.35])),
}, `uniform vec4 uRed, uBlue, uNight;
// 위쪽 경광등에서 나온 빛기둥: dir 방향(라디안, 0 = 바로 아래)으로, 퍼짐 w
float beam(vec2 p, vec2 src, float dir, float w){
  vec2 v = p - src;
  float ang = atan(v.x, -v.y);
  float d = ang - dir;
  float cone = exp(-d * d / (w * w));
  float rays = .75 + .25 * vnoise(vec2(ang * 40., uT * .6));
  return cone * rays * smoothstep(1.9, .2, length(v));
}
void main(){
  vec2 p = (vUv - .5) * vec2(uAsp, 1.);
  vec2 src = vec2(0., .62);
  float w = uT * 4.2; // 한 바퀴 약 1.5초
  // 빨강·파랑 반사판이 반 바퀴 어긋나 돌아요. 앞(우리 쪽)을 볼 때만 화면에 빛이 닿아요
  float fr = max(0., cos(w)), fb = max(0., cos(w + 3.14159));
  float r = beam(p, src, sin(w) * .95, .4) * fr;
  float b = beam(p, src, sin(w + 3.14159) * .95, .4) * fb;
  // 빛이 우리 쪽을 지날 때 경광등 자리가 환하게 번져요
  float glowR = exp(-length(p - src) * 5.) * pow(fr, 6.);
  float glowB = exp(-length(p - src) * 5.) * pow(fb, 6.);
  // 벽에 은은하게 남는 빛 (왼쪽 빨강, 오른쪽 파랑)
  float washR = (.35 + .25 * fr) * smoothstep(.9, -.6, p.x / uAsp);
  float washB = (.35 + .25 * fb) * smoothstep(-.9, .6, p.x / uAsp);
  // 겹쳐 칠하기: 어두운 밤 → 빨강 → 파랑 (밝은 화면에서도 색이 보여요) → 경광등 자리의 하얀 번짐은 더하기
  vec4 o = vec4(uNight.rgb * uNight.a, uNight.a);
  float ar = clamp((r * 1.3 + glowR + washR * .3) * uRed.a, 0., .85);
  o = o * (1. - ar) + vec4(uRed.rgb * ar, ar);
  float ab = clamp((b * 1.3 + glowB + washB * .3) * uBlue.a, 0., .85);
  o = o * (1. - ab) + vec4(uBlue.rgb * ab, ab);
  o.rgb += (uRed.rgb * glowR + uBlue.rgb * glowB) * .5;
  gl_FragColor = o * uEnv;
}`, (u, k) => { u.uEnv.value = envelope(k, 0.08, 0.86); });

/* ───────── 깜빡임 — 형광등이 지직거리며 꺼졌다 켜져요. 꺼진 사이에도 관 끝이 주황빛으로 남아요 ───────── */
// 원래 CSS와 같은 박자 (진행도, 어둠)
const FLICKER = [[0, 0], [0.1, 0.85], [0.14, 0], [0.3, 0.6], [0.33, 0], [0.55, 0.9], [0.6, 0.2], [0.64, 0.95], [0.8, 0], [1, 0]];
export const flickerDark = (k) => { let v = 0; for (const [at, dark] of FLICKER) if (k >= at) v = dark; return v; };
export const tubeFlicker = (look = {}) => (THREE, tools) => overlay(THREE, {
  uDark: { value: 0 }, uBuzz: { value: 0 },
  uShade: vec4u(THREE, pick(tools, '--color-gl-off', look.color, [0.01, 0.01, 0.02, 1])),
  uTube: vec4u(THREE, tools.tokenColor('--color-gl-tube', [0.86, 0.94, 1, 0.1])),
  uEnd: vec4u(THREE, tools.tokenColor('--color-gl-tube-end', [1, 0.55, 0.25, 0.8])),
}, `uniform float uDark, uBuzz; uniform vec4 uShade, uTube, uEnd;
void main(){
  vec2 p = (vUv - .5) * vec2(uAsp, 1.);
  // 꺼진 어둠: 천장 쪽이 아주 조금 덜 어두워요
  float dark = uDark * (1. - .08 * smoothstep(0., .5, p.y));
  vec3 col = uShade.rgb * dark;
  float a = dark;
  // 형광등 관 (화면 위 가운데): 꺼진 사이에 양 끝 필라멘트가 주황으로 달아올라요
  float halfLen = .32 * uAsp;
  float ty = .5 - .06;
  float along = smoothstep(halfLen + .02, halfLen - .02, abs(p.x));
  float across = exp(-pow((p.y - ty) * 90., 2.));
  float ends = exp(-pow((abs(p.x) - halfLen + .015) * 70., 2.)) * across;
  vec3 tube = uEnd.rgb * uEnd.a * ends * uDark * 1.4 + uTube.rgb * along * across * (1. - uDark) * .6;
  // 켜졌을 때: 차가운 형광빛이 방을 살짝 덮고, 웅 하고 떨려요
  float lit = (1. - uDark) * uTube.a * (1. + uBuzz * .8);
  col += uTube.rgb * lit;
  col += tube + uEnd.rgb * exp(-length(vec2(abs(p.x) - halfLen, p.y - ty)) * 14.) * uDark * .25;
  gl_FragColor = vec4(col, a) * uEnv;
}`, (u, k, t) => {
  u.uEnv.value = envelope(k, 0.02, 0.95);
  u.uDark.value = flickerDark(k);
  u.uBuzz.value = Math.sin(t * 50) * 0.5 + 0.5;
});

/* ───────── 눈부심 — 강한 빛을 정면으로 본 듯 화면이 하얗게 번지고, 렌즈에 빛살·고리·잔빛이 떠요 ───────── */
export const lensBloom = (look = {}) => (THREE, tools) => {
  const sx = (Math.random() - 0.5) * 0.5;
  return overlay(THREE, {
    uCore: vec4u(THREE, pick(tools, '--color-gl-bloom', look.color, [1, 0.98, 0.94, 0.9])),
    uWarm: vec4u(THREE, tools.tokenColor('--color-gl-bloom-warm', [1, 0.85, 0.6, 0.35])),
    uGhost1: vec4u(THREE, tools.tokenColor('--color-gl-ghost-1', [0.5, 1, 0.75, 0.16])),
    uGhost2: vec4u(THREE, tools.tokenColor('--color-gl-ghost-2', [0.6, 0.6, 1, 0.16])),
    uSrc: { value: new THREE.Vector2(sx, 0.18) }, uPow: { value: 0 },
  }, `uniform vec4 uCore, uWarm, uGhost1, uGhost2; uniform vec2 uSrc; uniform float uPow;
float disc(vec2 p, vec2 c, float r, float soft){ return smoothstep(r, r - soft, length(p - c)); }
void main(){
  vec2 p = (vUv - .5) * vec2(uAsp, 1.);
  vec2 src = uSrc * vec2(uAsp, 1.);
  vec2 v = p - src;
  float r = length(v);
  float ang = atan(v.y, v.x);
  // 빛 한가운데와 넓게 번지는 빛
  float core = exp(-r * 9.) + exp(-r * 2.6) * .55;
  // 빛살 (천천히 돌아요)과 가로로 길게 뻗는 줄
  float star = pow(abs(cos(ang * 6. + uT * .25)), 30.) * exp(-r * 2.8) * .5 + pow(vnoise(vec2(ang * 18., uT * .3)), 4.) * exp(-r * 3.5) * .5;
  float streak = exp(-abs(v.y) * 120.) * exp(-abs(v.x) * 1.3) * .8;
  // 렌즈 고리와, 화면 가운데를 지나 반대편에 뜨는 잔빛들
  float halo = exp(-pow((r - .42) * 22., 2.)) * .25;
  vec2 axis = -src;
  float g = disc(p, src + axis * 1.5, .07, .03) * .9 + disc(p, src + axis * 2.1, .14, .1) * .6;
  float g2 = disc(p, src + axis * .6, .04, .02) + disc(p, src + axis * 2.6, .05, .04) * .8;
  // 겹쳐 칠하기: 하얗게 뜬 화면 → 따뜻한 고리 → 색 잔빛 → 빛 한가운데 (밝은 화면에서도 렌즈 무늬가 보여요)
  float wash = uPow * .42 * uCore.a;
  vec4 o = vec4(uCore.rgb * wash, wash);
  float aw = clamp((halo * 2.2 + core * .45 + streak * .4) * uWarm.a * uPow, 0., .8);
  o = o * (1. - aw) + vec4(uWarm.rgb * aw, aw);
  float a1 = clamp(g * uGhost1.a * 2.2 * uPow, 0., .6);
  o = o * (1. - a1) + vec4(uGhost1.rgb * a1, a1);
  float a2 = clamp(g2 * uGhost2.a * 3. * uPow, 0., .6);
  o = o * (1. - a2) + vec4(uGhost2.rgb * a2, a2);
  float ac = clamp((core + star + streak) * uCore.a * uPow, 0., .97);
  o = o * (1. - ac) + vec4(uCore.rgb * ac, ac);
  gl_FragColor = o * uEnv;
}`, (u, k) => {
    u.uEnv.value = envelope(k, 0.08, 0.7);
    u.uPow.value = Math.min(1, k / 0.18) * (0.75 + 0.25 * Math.cos(k * 9));
  });
};

/* ───────── 3묶음: 장면 전환 ───────── */

/* ───────── [전환: 시야] — 어둠 속에서 눈이 적응하듯, 흐릿하고 색 없던 화면이 가운데부터 밝아지며 초점이 맞아요 ───────── */
export const adaptEyes = (snap) => (THREE, tools) => overlay(THREE, {
  ...pageUniforms(THREE, tools, snap),
  uDark: { value: 1 }, uBlur: { value: 1 }, uOpen: { value: 0 }, uProg: { value: 0 },
  uOff: vec4u(THREE, tools.tokenColor('--color-gl-off', [0.01, 0.01, 0.02, 1])),
  uSpot1: vec4u(THREE, tools.tokenColor('--color-gl-ghost-2', [0.6, 0.6, 1, 0.16])),
  uSpot2: vec4u(THREE, tools.tokenColor('--color-gl-ghost-1', [0.5, 1, 0.75, 0.16])),
}, `${PAGE}
uniform float uDark, uBlur, uOpen, uProg; uniform vec4 uOff, uSpot1, uSpot2;
void main(){
  vec2 px = vUv * uRes;
  // 초점이 안 맞은 흐림: 둥글게 9곳을 모아 평균
  vec2 r = vec2(14. / uRes.x, 14. / uRes.y) * uBlur;
  vec3 col = pageAt(vUv) * .2;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * .785398;
    col += pageAt(vUv + vec2(cos(a), sin(a)) * r) * .1;
  }
  // 어두울 땐 색이 빠져요 (밤눈)
  float grey = dot(col, vec3(.299, .587, .114));
  col = mix(col, vec3(grey), .8 * uDark);
  // 동공이 열리듯 가운데부터 밝아져요
  vec2 c = (vUv - .5) * vec2(uAsp, 1.);
  float open = smoothstep(uOpen, uOpen - .45, length(c) / max(uAsp, 1.) * 1.3);
  // 처음엔 온통 깜깜, 어둠이 걷히는 동안 가장자리가 더 오래 어두워요
  float shade = clamp(uDark * mix(1., .55, open) + (1. - open) * .45 * (1. - uProg), 0., 1.);
  col = mix(col, uOff.rgb, shade);
  // 어둠 속 자글자글한 점과, 눈앞에 떠도는 옅은 빛 얼룩
  col += (h21(floor(px / 2.) + floor(uT * 24.) * 7.) - .5) * .12 * shade;
  float blob1 = smoothstep(.62, .82, fbm(vUv * vec2(uAsp, 1.) * 2.2 + vec2(uT * .15, 0.)));
  float blob2 = smoothstep(.64, .84, fbm(vUv * vec2(uAsp, 1.) * 2.6 - vec2(0., uT * .12) + 7.));
  col += (uSpot1.rgb * blob1 * uSpot1.a + uSpot2.rgb * blob2 * uSpot2.a * .5) * .7 * shade;
  float a = uEnv;
  gl_FragColor = vec4(col * a, a);
}`, (u, k) => {
  u.uEnv.value = Math.min(1, (1 - k) / 0.12);
  const e = (a, b) => { const x = Math.min(1, Math.max(0, (k - a) / (b - a))); return x * x * (3 - 2 * x); };
  u.uDark.value = 1 - e(0.05, 0.8);
  u.uBlur.value = 1 - e(0.25, 0.92);
  u.uOpen.value = e(0.05, 0.8) * 1.6;
  u.uProg.value = e(0.3, 0.95);
});

/* ───────── [전환: 잔상] — 방금 본 글이 옆으로 비껴 겹쳐 남고, 옅은 막이 군데군데 녹듯 걷혀요 ───────── */
export const dissolveFilm = (snap) => (THREE, tools) => {
  const drift = [(Math.random() - 0.5) * 0.03, 0.012 + Math.random() * 0.01];
  return overlay(THREE, {
    ...pageUniforms(THREE, tools, snap),
    uDrift: { value: new THREE.Vector2(drift[0], drift[1]) }, uGo: { value: 0 },
    uFilm: vec4u(THREE, tools.tokenColor('--color-gl-film', [1, 0.96, 0.88, 0.3])),
  }, `${PAGE}
uniform vec2 uDrift; uniform float uGo; uniform vec4 uFilm;
void main(){
  // 잔상: 글자(바탕과 다른 곳)만 골라, 비껴 난 자리에 옅게
  vec2 g = vUv + uDrift * (.4 + uGo);
  vec3 pg = pageAt(g);
  float ink = clamp(length(pg - uBg.rgb) * 1.6, 0., 1.);
  float ga = ink * .5 * (1. - uGo * uGo) * edgeMask(g, .01);
  vec4 o = vec4(pg * ga, ga);
  // 옅은 막: 바탕색에 따뜻한 빛이 섞인 안개. 잡음이 낮은 곳부터 녹아 구멍이 나요
  vec3 film = mix(uBg.rgb, uFilm.rgb, uFilm.a * .45);
  float n = fbm(vUv * vec2(uAsp, 1.) * 3. + vec2(0., uT * .25));
  float th = uGo * 1.25 - .15;
  float fa = smoothstep(th, th + .22, n) * .94;
  // 녹는 가장자리는 살짝 밝게
  float rim = exp(-pow((n - th - .02) * 18., 2.)) * .25 * step(.01, uGo);
  vec3 fc = film + uFilm.rgb * rim;
  o = o * (1. - fa) + vec4(fc * fa, fa);
  gl_FragColor = o * uEnv;
}`, (u, k) => {
    u.uEnv.value = Math.min(1, (1 - k) / 0.1);
    const x = Math.min(1, k / 0.95);
    u.uGo.value = Math.pow(x, 1.25);
  });
};

/** 본문을 떠서 그리는 장면 전환 (cut-presets.js의 id) */
export const GL_CUT_SNAP = Object.freeze({ adapt: adaptEyes, dissolve: dissolveFilm });

/** 본문을 떠서 휘는 효과 (effect.js의 화면 효과 id) */
export const GL_WARP = Object.freeze({ ripple: waterRipple, static: tvStatic, rewind: tapeRewind, dizzy: dizzySway });

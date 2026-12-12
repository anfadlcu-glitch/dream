// 화면 효과 1묶음: 먹물·물결·노이즈(지지직)·되감기를 three.js로 다시 그려요.
// - 물결·노이즈·되감기: 지금 화면에 보이는 본문을 그림으로 떠서(snapPage) 셰이더가 진짜로 휘고 밀고 찢어요.
//   그림은 불투명이라 아래 진짜 본문은 그대로 두고 덮기만 해요 (끝나면 덮개만 사라져요).
// - 먹물: 물에 먹이 떨어진 듯 가장자리가 갈래갈래 번지며 화면을 덮었다가, 옅은 곳부터 걷혀요.
// - 셰이더는 미리 곱한 알파(rgb*a, a)로 내보내요. 색은 모두 tokens.css 변수에서 읽어요.
import { vec4u, pick } from './effects.js?v=2';
import { overlay, envelope } from './effects2.js?v=6';
import { paintDom } from './paper3d.js?v=p3i';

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
export const waterRipple = (snap) => (THREE, tools) => {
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
    u.uAmp.value = Math.sin(Math.PI * Math.min(1, Math.max(0, (k - 0.04) / 0.9)));
  });
};

/* ───────── 노이즈(지지직) — 화면이 가로로 찢겨 흔들리고, 눈보라 잡음과 주사선이 덮였다 걷혀요 ───────── */
export const tvStatic = (snap) => (THREE, tools) => overlay(THREE, {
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
  u.uSnow.value = Math.min(1, k / 0.18) * Math.min(1, (1 - k) / 0.35);
});

/* ───────── 되감기 — 비디오테이프를 되감듯 본문이 위아래로 감겨 돌고, 아래쪽이 찢기며 색이 번져요 ───────── */
export const tapeRewind = (snap) => (THREE, tools) => overlay(THREE, {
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
  u.uPow.value = Math.min(1, k / 0.1) * Math.min(1, (1 - k) / 0.12);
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

/** 본문을 떠서 휘는 효과 (effect.js의 화면 효과 id) */
export const GL_WARP = Object.freeze({ ripple: waterRipple, static: tvStatic, rewind: tapeRewind });

// 3단계: 예전부터 있던 연출을 three.js로 다시 그려요.
// 눈뜨기·문틈(전환) / 문틈 빛·CCTV·비상등·전등 잔광·필름 빛샘·시야 가림(화면) / 유리깨짐·스포트라이트(덮개) / 피 흐르는 글씨
// 셰이더는 미리 곱한 알파(rgb*a, a)로 내보내고, 색은 모두 tokens.css에서 읽어요.
import { NOISE, vec4u, layerMaterial, quad, pick } from './effects.js?v=2';

const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
/** 0→1→0: a까지 나타나고 b부터 사라짐 */
const envelope = (k, a, b) => Math.min(clamp01(k / a), clamp01((1 - k) / (1 - b)));

/** 화면 전체 덮개 하나짜리 연출 */
function overlay(THREE, uniforms, fragment, step) {
  const scene = new THREE.Scene();
  const base = { uT: { value: 0 }, uK: { value: 0 }, uAsp: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) }, uEnv: { value: 0 } };
  const all = { ...base, ...uniforms };
  scene.add(quad(THREE, layerMaterial(THREE, all, `${NOISE}
uniform float uT, uK, uAsp, uEnv; uniform vec2 uRes; varying vec2 vUv;
${fragment}`)));
  return {
    scene, camera: new THREE.Camera(),
    update(t, dt, w, h, k, view) {
      all.uT.value = t; all.uK.value = k; all.uAsp.value = w / h; all.uRes.value.set(w, h);
      step?.(all, k, t, view ?? { left: 0, top: 0, width: w, height: h });
    },
  };
}
const OUT = 'gl_FragColor = vec4(col * a, a);';

/* ───────── 전환: 눈뜨기 — 둥근 눈꺼풀이 흐릿하게 열렸다 한 번 깜빡이고 뜨여요 ───────── */
export const eyelidsCut = () => (THREE, tools) => overlay(THREE, {
  uOpen: { value: 0 },
  uLid: vec4u(THREE, tools.tokenColor('--color-gl-lid', [0.05, 0.03, 0.03, 1])),
  uGlow: vec4u(THREE, tools.tokenColor('--color-gl-lid-glow', [0.5, 0.12, 0.1, 0.5])),
}, `uniform float uOpen; uniform vec4 uLid, uGlow;
void main(){
  vec2 p = (vUv - .5) * 2.; p.x *= uAsp;
  float wx = p.x / uAsp;                     // -1 왼쪽 ~ 1 오른쪽
  float edge = uOpen * 1.15 * (1. - .6 * wx * wx);   // 가로로 긴 눈 모양 (양 끝이 조금 더 좁음)
  float d = abs(p.y) - edge;
  float soft = .05 + .4 * (1. - uK);
  float cover = smoothstep(-soft, soft, d);
  float glow = exp(-abs(d) * 5.) * (1. - uK * .7) * uGlow.a;
  float vig = smoothstep(.3, 1.6, length(p / vec2(uAsp, 1.))) * (1. - uK) * .7;
  float a = max(cover * uLid.a, vig);
  vec3 col = mix(uLid.rgb, uGlow.rgb, clamp(glow * (1. - cover * .5), 0., 1.));
  ${OUT}
}`, (u, k) => {
  // 반쯤 열림 → 한 번 깜빡 → 활짝
  u.uOpen.value = k < 0.4 ? 0.5 * ease(k / 0.4) : k < 0.55 ? 0.5 - 0.3 * ((k - 0.4) / 0.15) : 0.2 + 1.1 * ease((k - 0.55) / 0.45);
});

/* ───────── 전환: 문틈 — 양쪽 문이 안쪽으로 젖혀지며 사이로 빛이 쏟아져요 ───────── */
export const doorCut = () => (THREE, tools) => overlay(THREE, {
  uL: { value: 1 },
  uDoor: vec4u(THREE, tools.tokenColor('--color-gl-door', [0.08, 0.06, 0.05, 1])),
  uGap: vec4u(THREE, tools.tokenColor('--color-cine-gap', [1, 0.88, 0.7, 1])),
}, `uniform float uL; uniform vec4 uDoor, uGap;
void main(){
  float x = abs(vUv.x * 2. - 1.);          // 0 가운데 ~ 1 가장자리
  float inner = 1. - uL;                   // 문 사이 틈의 절반 폭
  float onDoor = step(inner, x);
  float across = clamp((1. - x) / max(uL, .001), 0., 1.);   // 문 안에서 경첩(0)→문 끝(1)
  float lit = exp(-(x - inner) * 7.) * (1. - uK * .5);       // 틈에서 문짝으로 번지는 빛
  vec3 door = uDoor.rgb * (.55 + .45 * across) + uGap.rgb * lit * .55;
  float fade = 1. - smoothstep(.82, 1., uK);
  float spill = exp(-abs(x - inner) * 26.) * (1. - uK) * .9;  // 틈 가장자리 빛줄기
  float rays = (.6 + .4 * fbm(vec2(vUv.y * 3., uT * .6))) * exp(-x * 2.2) * (1. - smoothstep(.2, .9, uK)) * .35;
  float a = onDoor * uDoor.a * fade;
  vec3 col = door;
  float la = clamp(spill + rays * (1. - onDoor), 0., 1.) * fade;
  col = (col * a + uGap.rgb * la * (1. - a));
  a = a + la * (1. - a);
  col /= max(a, .001);
  ${OUT}
}`, (u, k) => { const e = clamp01((k - 0.08) / 0.85); u.uL.value = Math.cos(e * e * (3 - 2 * e) * 1.45); });

/* ───────── 화면: 문틈 빛 — 문 아래 빛줄기와 위로 번지는 빛, 지나가는 두 발 그림자 ───────── */
export const doorGap = (look = {}) => (THREE, tools) => overlay(THREE, {
  uWalk: { value: -1 },
  uGapC: vec4u(THREE, pick(tools, '--color-cine-gap', look.color, [1, 0.88, 0.7, 1])),
  uLamp: vec4u(THREE, pick(tools, '--color-cine-lamp', look.color, [0.95, 0.87, 0.7, 0.4])),
  uDim: vec4u(THREE, tools.tokenColor('--color-cine-dim', [0.05, 0.06, 0.08, 0.21])),
}, `uniform float uWalk; uniform vec4 uGapC, uLamp, uDim;
void main(){
  float y0 = .07;
  float xm = smoothstep(.08, .2, vUv.x) * smoothstep(.92, .8, vUv.x);
  float legs = 1.;
  for (int i = 0; i < 2; i++) {
    float lx = uWalk + float(i) * .07;
    float spread = abs(vUv.x - lx) - (vUv.y - y0) * .18;   // 위로 갈수록 넓어지는 그림자
    legs *= mix(1., smoothstep(0., .025, spread), step(y0 - .01, vUv.y) * step(-.2, uWalk));
  }
  float line = exp(-abs(vUv.y - y0) * 160.) * xm;
  float fan = exp(-max(vUv.y - y0, 0.) * 7.) * step(y0 - .02, vUv.y) * xm * (.75 + .25 * fbm(vec2(vUv.x * 6., uT * .4)));
  float la = (line * uGapC.a + fan * uLamp.a) * legs * uEnv;
  float da = uDim.a * uEnv * (1. - la);
  vec3 col = (uDim.rgb * da + mix(uLamp.rgb, uGapC.rgb, line) * la);
  float a = clamp(da + la, 0., 1.); col /= max(a, .001);
  ${OUT}
}`, (u, k) => {
  u.uEnv.value = envelope(k, 0.18, 0.66);
  u.uWalk.value = k < 0.22 ? -1 : -0.15 + ((k - 0.22) / 0.63) * 1.3;
});

/* ───────── 화면: CCTV 프레임 누락 — 주사선·지지직, 멈춘 순간 화면이 찢겨요 (글자·시각은 CSS가 그대로) ───────── */
export const cctvNoise = () => (THREE, tools) => overlay(THREE, {
  uNoise: vec4u(THREE, tools.tokenColor('--color-gl-noise', [0.86, 0.9, 0.88, 0.35])),
  uScan: vec4u(THREE, tools.tokenColor('--color-gl-scan', [0.7, 0.86, 0.78, 0.12])),
}, `uniform vec4 uNoise, uScan;
void main(){
  vec2 px = vUv * uRes;
  float scan = step(.5, fract(px.y / 3.)) * uScan.a;
  float roll = exp(-abs(fract(vUv.y - uT * .35) - .5) * 30.) * .12;
  float freeze = smoothstep(.5, .55, uK) * smoothstep(.62, .57, uK);    // 시각이 건너뛰는 순간
  float row = floor(px.y / 6.);
  float tear = step(.82, h21(vec2(row, floor(uT * 24.)))) * freeze;
  float grain = h21(px + floor(uT * 30.) * 17.);
  float speck = step(1. - (.04 + freeze * .5), grain) * uNoise.a * (1. + freeze * 1.5);
  float a = clamp((scan + roll + speck + tear * .55) * uEnv, 0., 1.);
  vec3 col = mix(uScan.rgb, uNoise.rgb, step(.5, speck + tear));
  ${OUT}
}`, (u, k) => { u.uEnv.value = envelope(k, 0.12, 0.78); });

/* ───────── 화면: 비상등 훑기 — 천장의 경광등 빛줄기가 화면을 한 번 쓸고 지나가요 ───────── */
export const emergencySweep = (look = {}) => (THREE, tools) => overlay(THREE, {
  uAng: { value: -1.2 },
  uAlert: vec4u(THREE, pick(tools, '--color-gl-alert', look.color, [0.9, 0.12, 0.12, 0.55])),
  uDim: vec4u(THREE, tools.tokenColor('--color-cine-dim', [0.05, 0.06, 0.08, 0.21])),
}, `uniform float uAng; uniform vec4 uAlert, uDim;
void main(){
  vec2 src = vec2(.5, 1.06);
  vec2 v = (vUv - src) * vec2(uAsp, 1.);
  float ang = atan(v.x, -v.y);
  float beam = smoothstep(.2, .0, abs(ang - uAng)) * smoothstep(0., .12, length(v));
  float hit = smoothstep(.3, .0, abs(uAng)) * .3;            // 정면을 지날 때 방 전체가 붉어짐
  float bulb = exp(-length(v) * 22.);
  float la = clamp((beam * 1.1 + hit + bulb) * uAlert.a * uEnv, 0., 1.);
  float da = uDim.a * uEnv * (1. - la);
  vec3 col = (uDim.rgb * da + uAlert.rgb * la);
  float a = clamp(da + la, 0., 1.); col /= max(a, .001);
  ${OUT}
}`, (u, k) => { u.uEnv.value = envelope(k, 0.15, 0.8); u.uAng.value = -0.62 + k * 1.24; });

/* ───────── 화면: 전등 잔광 — 불이 꺼지고 천장 형광등 자국이 천천히 식어요 ───────── */
export const lampAfterglow = (look = {}) => (THREE, tools) => overlay(THREE, {
  uOff: { value: 0 },
  uTube: vec4u(THREE, tools.tokenColor('--color-gl-tube', [0.92, 0.96, 1, 0.9])),
  uLamp: vec4u(THREE, pick(tools, '--color-cine-lamp', look.color, [0.95, 0.87, 0.7, 0.5])),
  uDark: vec4u(THREE, tools.tokenColor('--color-gl-dark', [0.02, 0.02, 0.04, 0.8])),
}, `uniform float uOff; uniform vec4 uTube, uLamp, uDark;
void main(){
  float tube = exp(-abs(vUv.y - .93) * 70.) * smoothstep(.15, .3, vUv.x) * smoothstep(.85, .7, vUv.x);
  float halo = exp(-max(.93 - vUv.y, 0.) * 4.) * smoothstep(0., .4, vUv.x) * smoothstep(1., .6, vUv.x);
  float cool = exp(-uOff * 3.2);                                   // 꺼진 뒤 식어 가는 정도
  float flick = uK < .1 ? step(.5, fract(uT * 23.)) : 1.;
  vec3 glowC = mix(uLamp.rgb, uTube.rgb, cool);
  float la = (tube * uTube.a + halo * uLamp.a * .8) * (uOff > 0. ? cool : flick * .6) * uEnv;
  float da = uDark.a * clamp(uOff * 4., 0., 1.) * uEnv * (1. - la);
  vec3 col = uDark.rgb * da + glowC * la;
  float a = clamp(da + la, 0., 1.); col /= max(a, .001);
  ${OUT}
}`, (u, k) => { u.uEnv.value = Math.min(1, clamp01((1 - k) / 0.25)); u.uOff.value = Math.max(0, (k - 0.1) * 1.4); });

/* ───────── 화면: 필름 빛샘 — 가장자리에서 따뜻한 빛이 일렁이며 스며들고 필름 입자가 보여요 ───────── */
export const filmLeak = (look = {}) => (THREE, tools) => overlay(THREE, {
  uFilm: vec4u(THREE, pick(tools, '--color-cine-film', look.color, [0.89, 0.46, 0.2, 0.45])),
  uFilm2: vec4u(THREE, tools.tokenColor('--color-gl-film-2', [1, 0.77, 0.35, 0.5])),
  uFilm3: vec4u(THREE, tools.tokenColor('--color-gl-film-3', [0.86, 0.24, 0.24, 0.35])),
}, `uniform vec4 uFilm, uFilm2, uFilm3;
void main(){
  vec2 p = vec2(vUv.x * uAsp, vUv.y);
  float n = fbm(p * 2.2 + vec2(uT * .25, -uT * .15));
  float left = smoothstep(.75, 0., vUv.x + (n - .5) * .5 - .1 * sin(uT * 1.3)) * smoothstep(1., .2, abs(vUv.y - .55));
  float corner = smoothstep(.85, 0., length((vUv - vec2(1.02, 1.05)) * vec2(uAsp, 1.)) + (n - .5) * .4);
  float streak = exp(-abs(vUv.x - .1 - uK * .25) * 30.) * .4 * smoothstep(.2, .5, uK) * smoothstep(.7, .45, uK);
  vec3 col = uFilm.rgb * left * uFilm.a + uFilm2.rgb * corner * uFilm2.a + uFilm3.rgb * streak * uFilm3.a * 2.;
  float la = clamp(left * uFilm.a + corner * uFilm2.a + streak * uFilm3.a * 2., 0., 1.);
  float grain = (h21(vUv * uRes + floor(uT * 24.) * 7.) - .5) * .08;
  float a = clamp((la + abs(grain)) * uEnv, 0., 1.);
  col = (col + (grain > 0. ? vec3(abs(grain)) : vec3(0.))) * uEnv;
  col /= max(a, .001);
  ${OUT}
}`, (u, k) => { u.uEnv.value = envelope(k, 0.27, 0.53); });

/* ───────── 화면: 시야 가림 — 흐릿한 사람 그림자가 시야 가장자리를 스치고 지나가요 ───────── */
export const passingShadow = (look = {}) => (THREE, tools) => overlay(THREE, {
  uX: { value: -1 },
  uShade: vec4u(THREE, pick(tools, '--color-cine-shadow', look.color, [0.05, 0.06, 0.08, 0.89])),
}, `uniform float uX; uniform vec4 uShade;
void main(){
  vec2 p = vec2((vUv.x - uX) * uAsp, vUv.y);
  float body = smoothstep(.55, .0, length((p - vec2(0., .38)) / vec2(.55, 1.15)));
  float head = smoothstep(.22, .0, length(p - vec2(0., .98)));
  float blur = .7 + .3 * fbm(vec2(vUv.y * 4., uT * 2.));
  float vig = smoothstep(.35, 0., vUv.x) * .35;
  float a = clamp((max(body, head) * blur + vig) * uShade.a * uEnv, 0., 1.);
  vec3 col = uShade.rgb;
  ${OUT}
}`, (u, k) => { u.uEnv.value = envelope(k, 0.3, 0.65); u.uX.value = -0.4 + 0.55 * Math.sin(Math.PI * k); });

/* ───────── 덮개: 유리깨짐 — 한 점에서 거미줄처럼 금이 퍼지고 조각마다 빛이 달라요 ───────── */
export const glassCrack = () => (THREE, tools) => {
  const seed = Math.random() * 100;
  return overlay(THREE, {
    uC: { value: new THREE.Vector2(0.38 + Math.random() * 0.24, 0.45 + Math.random() * 0.2) }, uSeed: { value: seed }, uGrow: { value: 0 },
    uLine: vec4u(THREE, tools.tokenColor('--color-gl-crack', [1, 1, 1, 0.9])),
    uShade: vec4u(THREE, tools.tokenColor('--color-gl-crack-shade', [0.08, 0.1, 0.14, 0.55])),
  }, `uniform vec2 uC; uniform float uSeed, uGrow; uniform vec4 uLine, uShade;
void main(){
  vec2 d = (vUv - uC) * vec2(uAsp, 1.);
  float r = length(d), ang = atan(d.y, d.x);
  const float N = 15.;
  float s = (ang / 6.28318 + .5) * N; float id = floor(s); float f = fract(s);
  float center = .5 + (h21(vec2(id, uSeed)) - .5) * .5 + sin(r * 18. + id) * .03;
  float dist = abs(f - center) * r * 6.28318 / N;
  float reach = (.35 + h21(vec2(id, uSeed + 3.)) * 1.1) * uGrow;
  float w = .0016 + .003 * exp(-r * 4.);
  float radial = smoothstep(w, 0., dist) * step(r, reach);
  // 고리처럼 이어진 금 (방사선 사이의 짧은 선분)
  float chord = r * cos((f - center) * 6.28318 / N);
  float ring = 0.;
  for (int j = 0; j < 4; j++) {
    float R = (.06 + float(j) * .09 + h21(vec2(id, float(j) + uSeed)) * .03);
    float on = step(h21(vec2(id * 7. + float(j), uSeed)), .7) * step(R, uGrow * .5);
    ring = max(ring, smoothstep(w * 1.2, 0., abs(chord - R)) * on);
  }
  float ringId = floor(chord / .09);
  float shard = (h21(vec2(id, ringId + uSeed)) - .5) * step(r, .5 * uGrow) * .5;
  float core = exp(-r * 40.) * uGrow;
  float line = clamp(max(radial, ring) + core, 0., 1.);
  float shadow = smoothstep(w * 2., 0., dist - w) * step(r, reach) * .3;
  float fade = 1. - smoothstep(.82, 1., uK);
  float flash = exp(-uK * 30.) * .5;
  float a = clamp(line * uLine.a + shadow * uShade.a * (1. - line) + abs(shard) * .08 + flash, 0., 1.) * fade;
  vec3 col = mix(shard > 0. ? uLine.rgb : uShade.rgb, uLine.rgb, line);
  col = mix(col, uShade.rgb, shadow * (1. - line) * .8);
  ${OUT}
}`, (u, k) => { u.uGrow.value = ease(k / 0.12); });
};

/* ───────── 덮개: 스포트라이트 — 위에서 내려오는 원뿔 빛과 바닥의 빛 웅덩이, 빛 속 먼지 ───────── */
export const spotlight = (look = {}) => (THREE, tools) => overlay(THREE, {
  uDark: vec4u(THREE, tools.tokenColor('--color-gl-spot-dark', [0.02, 0.02, 0.04, 0.86])),
  uSpot: vec4u(THREE, pick(tools, '--color-gl-spot', look.color, [1, 0.95, 0.84, 0.3])),
}, `uniform vec4 uDark, uSpot;
void main(){
  vec2 p = vec2((vUv.x - .5) * uAsp, vUv.y);
  float pool = smoothstep(.62, .3, length((p - vec2(0., .42)) / vec2(1., .82)));
  float half_ = .05 + (1.1 - vUv.y) * .26;
  float cone = smoothstep(half_, half_ * .55, abs(p.x)) * step(.3, vUv.y);
  float rays = .7 + .3 * fbm(vec2(p.x / max(half_, .05) * 3., uT * .3));
  vec2 g = floor(vUv * uRes / 3.);
  float mote = step(.997, h21(g + floor(uT * 2.) * 3.)) * cone;
  float light = clamp(pool + cone * .5, 0., 1.);
  float da = uDark.a * (1. - light) * uEnv;
  float la = (cone * rays * .55 + pool * .35 + mote * 2.) * uSpot.a * uEnv;
  vec3 col = uDark.rgb * da + uSpot.rgb * la;
  float a = clamp(da + la, 0., 1.); col /= max(a, .001);
  ${OUT}
}`, (u, k, t) => {
  // 켜질 때 한두 번 깜빡여요
  const on = k < 0.12 ? (Math.sin(t * 60) > -0.2 ? ease(k / 0.12) : 0.25) : 1;
  u.uEnv.value = on * clamp01((1 - k) / 0.15);
});

/* ───────── 피 흐르는 글씨 — 글자 아래로 번들거리는 피가 흘러내려요 (글자 자리를 따라가요) ───────── */
const MAX_DRIPS = 16;
export const bloodDrips = (paragraph) => (THREE, tools) => {
  // 글자가 한 자씩 찍히므로, 핏방울 글자는 화면에 나타난 순간부터 흐르기 시작해요
  const plan = Array.from({ length: MAX_DRIPS }, () => ({ born: -1, delay: 0.2 + Math.random() * 0.5, speed: 0.55 + Math.random() * 0.6, reach: 1.5 + Math.random() * 1.8, width: 0.9 + Math.random() * 0.7 }));
  const drips = Array.from({ length: MAX_DRIPS }, () => new THREE.Vector4(0, 0, 0, 0));
  return overlay(THREE, {
    uDrips: { value: drips }, uCount: { value: 0 },
    uBlood: vec4u(THREE, tools.tokenColor('--color-fx-blood', [0.55, 0.05, 0.08, 1])),
    uDarkB: vec4u(THREE, tools.tokenColor('--color-fx-blood-dark', [0.3, 0.02, 0.04, 1])),
    uGlint: vec4u(THREE, tools.tokenColor('--color-gl-glint', [1, 1, 1, 0.8])),
  }, `uniform vec4 uDrips[${MAX_DRIPS}]; uniform int uCount; uniform vec4 uBlood, uDarkB, uGlint;
float sdDrips(vec2 q){
  float d = 1e5;
  for (int i = 0; i < ${MAX_DRIPS}; i++) {
    if (i >= uCount) break;
    vec4 s = uDrips[i];                      // x, 위쪽 y, 굵기, 흐른 길이 (px, 위가 +)
    if (s.w <= 0.) continue;
    float y = clamp(q.y, s.y - s.w, s.y);
    float taper = mix(1., .55, (s.y - y) / max(s.w, 1.));
    float stream = length(q - vec2(s.x, y)) - s.z * taper;
    float head = length((q - vec2(s.x, s.y - s.w)) * vec2(1., .85)) - s.z * 1.9;
    float k = s.z * 1.5; float hh = clamp(.5 + .5 * (head - stream) / k, 0., 1.);
    float m = mix(head, stream, hh) - k * hh * (1. - hh);
    d = min(d, m);
  }
  return d;
}
void main(){
  vec2 q = vUv * uRes;
  float d = sdDrips(q);
  if (d > 2.) discard;
  float a = smoothstep(1., -1., d) * uEnv;
  vec2 n = normalize(vec2(sdDrips(q + vec2(1., 0.)) - d, sdDrips(q + vec2(0., 1.)) - d) + 1e-4);
  float spec = pow(max(dot(n, normalize(vec2(-.6, .8))), 0.), 6.) * smoothstep(0., -2.5, d);
  vec3 col = mix(uBlood.rgb, uDarkB.rgb, smoothstep(-1., -5., d) * .2 + .35 * max(-n.y, 0.));
  col = mix(col, uGlint.rgb, spec * uGlint.a * .8);
  ${OUT}
}`, (u, k, t, view) => {
    u.uEnv.value = clamp01((1 - k) / 0.18);
    const height = view.height;
    const chars = [...paragraph.querySelectorAll('.fx-ch.drip')].slice(0, MAX_DRIPS);
    u.uCount.value = chars.length;
    chars.forEach((ch, i) => {
      const box = ch.getBoundingClientRect();
      const p = plan[i];
      if (p.born < 0) p.born = t;
      const grow = ease((t - p.born - p.delay) * p.speed / 2.2) * box.height * p.reach;
      drips[i].set(box.left - view.left + box.width * (0.3 + 0.3 * (i % 3) / 2), height - (box.top - view.top + box.height * 0.82), 1.4 * p.width, grow);
    });
  });
};

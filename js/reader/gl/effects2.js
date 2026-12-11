// 화면 전체 덮개 셰이더의 공용 틀과 [피] 흐르는 글씨.
// 3단계 연출(눈뜨기·문틈·비상등…)은 effects3.js에 있어요.
// 셰이더는 미리 곱한 알파(rgb*a, a)로 내보내고, 색은 모두 tokens.css에서 읽어요.
import { NOISE, vec4u, layerMaterial, quad, pick } from './effects.js?v=2';

export const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
/** 0→1→0: a까지 나타나고 b부터 사라짐 */
export const envelope = (k, a, b) => Math.min(clamp01(k / a), clamp01((1 - k) / (1 - b)));

/** 화면 전체 덮개 하나짜리 연출 */
export function overlay(THREE, uniforms, fragment, step) {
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
export const OUT = 'gl_FragColor = vec4(col * a, a);';

/* ───────── 피 흐르는 글씨 — 글자 밑에서 핏물이 천천히 흘러내리다 끝에 방울이 맺혀요 ─────────
   핏물 자리·굵기·길이·속도는 글자마다 정해진 CSS 변수(--drip-x, --drip-w, --drip, --drip-dur)를 그대로 읽어요.
   그래서 three.js 피가 사라지고 CSS 핏물이 남을 때 모양이 똑같아요. */
const MAX_DRIPS = 16;
const dripLook = new WeakMap();
function readDrip(ch) {
  let look = dripLook.get(ch);
  if (!look) {
    const css = getComputedStyle(ch);
    const num = (name, fallback) => { const v = parseFloat(css.getPropertyValue(name)); return Number.isFinite(v) ? v : fallback; };
    const font = parseFloat(css.fontSize) || 16;
    look = { x: num('--drip-x', 42) / 100, w: num('--drip-w', 2.4), len: num('--drip', 1.05) * font, dur: num('--drip-dur', 2.6), seed: Math.random() * 6.28, born: -1 };
    dripLook.set(ch, look);
  }
  return look;
}
/** CSS의 cubic-bezier(.25,.6,.35,1)와 비슷하게: 처음엔 빨리, 끝에서 천천히 멎어요 */
const dripEase = (x) => 1 - Math.pow(1 - clamp01(x), 2.4);
export const bloodDrips = (paragraph) => (THREE, tools) => {
  const drips = Array.from({ length: MAX_DRIPS }, () => new THREE.Vector4(0, 0, 0, 0));
  const seeds = Array.from({ length: MAX_DRIPS }, () => 0);
  return overlay(THREE, {
    uDrips: { value: drips }, uSeed: { value: seeds }, uCount: { value: 0 },
    uBlood: vec4u(THREE, tools.tokenColor('--color-fx-blood', [0.55, 0.05, 0.08, 1])),
    uDarkB: vec4u(THREE, tools.tokenColor('--color-fx-blood-dark', [0.3, 0.02, 0.04, 1])),
    uFresh: vec4u(THREE, tools.tokenColor('--color-fx-blood-fresh', [0.7, 0.08, 0.12, 1])),
    uSheen: vec4u(THREE, tools.tokenColor('--color-fx-blood-sheen', [1, 0.86, 0.86, 0.5])),
  }, `uniform vec4 uDrips[${MAX_DRIPS}]; uniform float uSeed[${MAX_DRIPS}]; uniform int uCount; uniform vec4 uBlood, uDarkB, uFresh, uSheen;
float sdDrips(vec2 q){
  float d = 1e5;
  for (int i = 0; i < ${MAX_DRIPS}; i++) {
    if (i >= uCount) break;
    vec4 s = uDrips[i];                      // x, 위쪽 y, 굵기(px), 흐른 길이 (px, 위가 +)
    if (s.w <= .5) continue;
    float r = s.z * .5;
    float y = clamp(q.y, s.y - s.w, s.y);
    float along = (s.y - y) / max(s.w, 1.);
    // 아주 살짝 구불거리며, 아래로 갈수록 가늘어져요
    float wob = sin((s.y - y) * .09 + uSeed[i]) * .45 * along;
    // 글자 밑에서 흘러나오는 자리는 넓게 고였다가 가늘어져요
    float neck = exp(-(s.y - y) / 2.5);
    float stream = length(q - vec2(s.x + wob, y)) - r * (mix(1., .8, along) + neck * .5);
    // 끝에 맺힌 방울 (아래가 조금 더 무거운 물방울 모양)
    vec2 b = q - vec2(s.x + sin(s.w * .09 + uSeed[i]) * .45, s.y - s.w);
    float grown = smoothstep(r * 2., r * 6., s.w);
    float bead = length(b * vec2(1., b.y < 0. ? .8 : .62)) - r * mix(1., 1.7, grown);
    float k = r * 1.4; float hh = clamp(.5 + .5 * (bead - stream) / k, 0., 1.);
    d = min(d, mix(bead, stream, hh) - k * hh * (1. - hh));
  }
  return d;
}
void main(){
  vec2 q = vUv * uRes;
  float d = sdDrips(q);
  if (d > 1.5) discard;
  float a = smoothstep(.8, -.8, d) * uEnv;
  vec2 g = vec2(sdDrips(q + vec2(.75, 0.)) - d, sdDrips(q + vec2(0., .75)) - d);
  vec2 n = normalize(g + 1e-4);
  // 얇은 가장자리는 선명한 붉은색, 두꺼운 속은 검붉게
  float depth = smoothstep(-.2, -2.2, d);
  vec3 col = mix(mix(uFresh.rgb, uBlood.rgb, .65), uDarkB.rgb, .2 + depth * .5);
  // 젖은 표면: 왼쪽 위에서 오는 빛이 가늘게 맺혀요 (방울에서 가장 또렷)
  float sheen = pow(max(dot(n, normalize(vec2(-.7, .6))), 0.), 14.) * smoothstep(-.4, -1.6, d) * smoothstep(-4., -1.8, d);
  col = mix(col, uSheen.rgb, sheen * uSheen.a);
  ${OUT}
}`, (u, k, t, view) => {
    u.uEnv.value = clamp01((1 - k) / 0.18);
    const height = view.height;
    const chars = [...paragraph.querySelectorAll('.fx-ch.drip')].slice(0, MAX_DRIPS);
    u.uCount.value = chars.length;
    chars.forEach((ch, i) => {
      const box = ch.getBoundingClientRect();
      const look = readDrip(ch);
      if (look.born < 0) look.born = t;
      const grow = dripEase((t - look.born - 0.3) / look.dur) * look.len;
      seeds[i] = look.seed;
      drips[i].set(box.left - view.left + box.width * look.x, height - (box.top - view.top + box.height * 0.5), look.w, grow + box.height * 0.06);
    });
  });
};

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
  // 두꺼운 가운데는 짙고, 가장자리는 얇아 빛이 비쳐요
  float depth = smoothstep(0., -4., d);
  vec3 col = mix(uBlood.rgb, uDarkB.rgb, depth * .55 + .3 * max(-n.y, 0.));
  float spec2 = pow(max(dot(n, normalize(vec2(.7, .5))), 0.), 10.) * smoothstep(0., -1.5, d) * .45;
  spec += spec2;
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
      drips[i].set(box.left - view.left + box.width * (0.3 + 0.3 * (i % 3) / 2), height - (box.top - view.top + box.height * 0.82), 2.3 * p.width, grow);
    });
  });
};

// 종이 소품 3D 3단계: 눌린 글씨 · 김 닦기 · 비밀 잉크 · 검열 삭제 · 기록 비교 · 통장 정리
// 원래 DOM 소품이 글·단추·손동작을 그대로 맡고, three.js는 그 위에 진짜 재질(빛·물기·잉크 광택·말림)을 그려요.
// 색은 전부 토큰(tokens.css)에서 읽어요.
import { bakeGl } from './runtime.js?v=fxs2';
import { clamp, ease, cssVar, paperStage, textureOf, colorOf, underMaterial, paperShine, showThrough, mirrored } from './paper3d.js?v=fxs2';

/* ───────── 공통: 소품 자리에 딱 맞는 평면 하나 + 직접 쓴 셰이더 ───────── */
const VERT = `varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/** 셰이더 끝: 선형 색 → 화면 색 */
const OUT = '#include <colorspace_fragment>';

/** 토큰 색과 알파 */
function tokenRGBA(THREE, tools, name, fallback = '--color-paper') {
  const [r, g, b, a] = tools.cssColor(cssVar(name) || cssVar(fallback));
  return { color: new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace), a: a ?? 1 };
}
/** 색 공간 변환 없이 쓰는 데이터 그림 (높이·물기 같은 값) */
function dataTexture(THREE, canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}
/**
 * el 자리에 평면을 깔고 frag 셰이더로 칠해요.
 * @param {{ el: Element, fragment: string, uniforms: Record<string, { value: any }>, transparent?: boolean }} o
 */
function flatSheet(THREE, tools, { el, fragment, uniforms, transparent = false }) {
  const stage = paperStage(THREE, tools, 20, 0.4);
  const U = { uPx: { value: new THREE.Vector2(1, 1) }, ...uniforms };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: U, vertexShader: VERT, fragmentShader: fragment, transparent,
  }));
  stage.scene.add(mesh);
  return {
    stage, mesh, U,
    /** 그릴 자리에 맞추고 소품 크기(px)를 돌려줘요 */
    fit(view, rect = el.getBoundingClientRect()) {
      const P = stage.place(view, rect);
      mesh.position.set(P.x, P.y, 0); mesh.scale.set(P.w, P.h, 1);
      U.uPx.value.set(rect.width, rect.height);
      return P;
    },
  };
}

/** 글자 그림(알파)을 살짝 번지게: 눌린 홈의 비탈 (canvas filter가 없는 기기도 되게 여러 번 겹쳐 그려요) */
export function softenInk(source, radius = 1.6) {
  const c = document.createElement('canvas');
  c.width = source.width; c.height = source.height;
  const g = c.getContext('2d');
  const taps = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
  g.globalAlpha = 1 / 3;
  for (const [x, y] of taps) g.drawImage(source, x * radius * 2, y * radius * 2);
  return c;
}

/* ───────── 눌린 글씨: 윗장에 꾹 눌러 쓴 자국. 낮게 비춘 빛에만 홈이 드러나요 ───────── */
const IMPRESS_FRAG = `uniform sampler2D map; uniform sampler2D dents; uniform vec2 uPx; uniform vec3 uLight; uniform float uRake; uniform float uDepth; uniform vec3 uWarm;
  varying vec2 vUv;
  float h(vec2 uv) { return -texture2D(dents, uv).a; }
  void main() {
    vec2 px = 1.0 / uPx;
    float dx = h(vUv + vec2(px.x, 0.0)) - h(vUv - vec2(px.x, 0.0));
    float dy = h(vUv + vec2(0.0, px.y)) - h(vUv - vec2(0.0, px.y));
    vec3 n = normalize(vec3(-dx * uDepth, -dy * uDepth, 1.0));
    vec3 p = vec3(vUv * uPx, 0.0);
    vec3 L = normalize(uLight - p);
    float dist = length(uLight.xy - p.xy);
    float pool = exp(-dist * dist / (uPx.x * uPx.x * 0.35));
    // 평평한 곳은 그대로, 빛 쪽으로 기운 비탈은 밝게, 반대쪽은 어둡게
    float rake = (dot(n, L) - L.z) * 1.3;
    vec4 t = texture2D(map, vUv);
    vec3 c = t.rgb * (1.0 - 0.3 * uRake + 0.22 * uRake * pool);
    c += uWarm * (0.05 * uRake * pool);
    c += vec3(rake) * uRake * (0.35 + 0.65 * pool) * 0.42;
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), t.a);
    ${OUT}
  }`;
/**
 * @param {{ el: Element, paper: HTMLCanvasElement, dents: HTMLCanvasElement, state: { x: number, y: number, rake: number, holding?: boolean, sweepAt?: number } }} o
 * state.x, y: 빛이 오는 자리 (소품 안 px). rake: 0 정면 빛 → 1 낮게 비춘 빛
 */
export const impressSheet = ({ el, paper, dents, state, bake = false }) => (THREE, tools) => {
  const tex = textureOf(THREE, paper), dtex = dataTexture(THREE, dents);
  const S = flatSheet(THREE, tools, {
    el, fragment: IMPRESS_FRAG, uniforms: {
      map: { value: tex }, dents: { value: dtex }, uLight: { value: new THREE.Vector3() }, uRake: { value: 0 },
      uDepth: { value: 1.1 }, uWarm: { value: colorOf(THREE, tools, '--color-paper-crease-light', '--color-gl-glint') },
    },
  });
  let shown = 0;
  return {
    scene: S.stage.scene, camera: S.stage.camera,
    still: () => !state.holding && !state.sweepAt && Math.abs(shown - state.rake) < 1e-3,
    update(t, dt, w, h, k, view) {
      const rect = bake ? { left: 0, top: 0, width: w, height: h } : el.getBoundingClientRect();
      S.fit(bake ? { left: 0, top: 0, width: w, height: h } : view, rect);
      let x = state.x, y = state.y;
      if (state.sweepAt) {
        // 다 드러나면 빛이 왼쪽 위에서 비스듬히 한 번 쓸고 지나가요
        const q = ease((performance.now() - state.sweepAt) / 900);
        x = -0.3 * rect.width + q * 0.9 * rect.width; y = -0.2 * rect.height + q * 0.5 * rect.height;
      }
      shown = bake ? state.rake : shown + (state.rake - shown) * Math.min(1, dt * 9);
      // 셰이더 좌표: 아래가 0 (uv), 빛 높이는 낮게
      S.U.uLight.value.set(x, rect.height - y, 26);
      S.U.uRake.value = shown;
    },
    dispose() { tex.dispose(); dtex.dispose(); },
  };
};
/** 끝난 모습: 홈 그늘만 중간 회색 종이에 구워 --p3-shade로 */
export function bakeDents(target, dents) {
  const w = target.offsetWidth || 1, h = target.offsetHeight || 1;
  const gray = document.createElement('canvas');
  gray.width = dents.width; gray.height = dents.height;
  const g = gray.getContext('2d');
  g.fillStyle = cssVar('--color-gl-neutral'); g.fillRect(0, 0, gray.width, gray.height);
  const image = bakeGl(impressSheet({ el: target, paper: gray, dents, state: { x: -w * 0.2, y: -h * 0.3, rake: 0.75 }, bake: true }), w, h);
  if (!image) return false;
  target.style.setProperty('--p3-shade', `url(${image.toDataURL('image/png')})`);
  return true;
}

/* ───────── 김 서린 유리: 뿌연 김 + 맺힌 물방울. 닦은 자리만 맑고, 닦인 가장자리에서 물이 흘러내려요 ───────── */
const GLASS_FRAG = `uniform sampler2D map; uniform sampler2D map2; uniform sampler2D wipe; uniform vec2 uPx; uniform float uMix; uniform float uOpen; uniform float uTime;
  uniform vec3 uFog; uniform vec4 uDrips[8];
  varying vec2 vUv;
  float rnd(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec3 scene(vec2 uv) { return mix(texture2D(map, uv).rgb, texture2D(map2, uv).rgb, uMix); }
  vec3 blurred(vec2 uv) {
    vec2 r = 0.8 / uPx; vec3 s = vec3(0.0);
    for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) s += scene(uv + vec2(float(i), float(j)) * r);
    return s / 25.0;
  }
  void main() {
    vec2 p = vUv * uPx;
    // 닦은 자국 + 다 닦으면 가운데 넓은 띠
    float band = smoothstep(0.08, 0.24, vUv.y) * (1.0 - smoothstep(0.8, 0.94, vUv.y));
    float clear = max(texture2D(wipe, vUv).r, uOpen * band);
    // 흘러내린 물길: 김이 씻겨 맑아요
    float trail = 0.0; vec2 bead = vec2(0.0); float beadA = 0.0;
    for (int i = 0; i < 8; i++) {
      vec4 d = uDrips[i];
      if (d.w <= 0.0) continue;
      float wx = 1.0 - smoothstep(d.w * 0.5, d.w * 0.9, abs(p.x - d.x - sin(p.y * 0.07 + d.x) * 1.5));
      trail = max(trail, wx * step(d.z, p.y) * step(p.y, d.y));
      vec2 q = (p - vec2(d.x, d.z)) / vec2(d.w, d.w * 1.25);
      float r = length(q);
      if (r < 1.0) { bead = q; beadA = 1.0 - smoothstep(0.85, 1.0, r); }
    }
    clear = max(clear, trail * 0.6);
    // 김 속 작은 물방울 (자리마다 하나, 닦인 곳엔 거의 없음)
    vec2 cell = floor(p / 6.0); vec2 f = fract(p / 6.0) - 0.5;
    vec2 off = vec2(rnd(cell), rnd(cell + 9.1)) - 0.5;
    float rad = 0.08 + 0.2 * pow(rnd(cell + 3.7), 2.0);
    float dr = length(f - off * 0.5);
    float drop = 0.7 * (1.0 - smoothstep(rad * 0.6, rad, dr)) * (1.0 - clear) * step(0.55, rnd(cell + 1.3));
    vec2 lens = (f - off * 0.5) / max(rad, 0.01);
    vec3 sharp = scene(vUv);
    vec3 fogged = mix(blurred(vUv), uFog, 0.24);
    vec3 c = mix(fogged, sharp, clear);
    // 물방울: 뒤가 거꾸로 비쳐 보이고, 위쪽 가장자리는 빛나고 아래는 어두워요
    vec3 inDrop = mix(scene(vUv - lens * 3.0 / uPx), uFog, 0.2);
    c = mix(c, inDrop, drop);
    c += uFog * 0.5 * drop * smoothstep(0.2, 0.0, length(lens - vec2(-0.35, 0.4)));
    c *= 1.0 - 0.25 * drop * smoothstep(0.4, 1.0, dot(lens, vec2(0.5, -0.7)));
    // 흘러내리는 큰 물방울
    if (beadA > 0.0) {
      vec3 b = mix(scene(vUv - bead * 5.0 / uPx), uFog, 0.18);
      b += uFog * 0.8 * smoothstep(0.32, 0.0, length(bead - vec2(-0.3, 0.42)));
      b *= 1.0 - 0.3 * smoothstep(0.5, 1.0, dot(bead, vec2(0.4, -0.8)));
      c = mix(c, b, beadA);
    }
    // 유리 겉면 비스듬한 반사
    float sheen = smoothstep(0.0, 1.0, 1.0 - abs(vUv.x - vUv.y * 0.6 - 0.15) * 3.0);
    c += uFog * 0.05 * sheen;
    gl_FragColor = vec4(c, 1.0);
    ${OUT}
  }`;
/**
 * @param {{ el: Element, front: HTMLCanvasElement, back: HTMLCanvasElement, wipe: HTMLCanvasElement, state: { mixAt?: number, openAt?: number, dirty?: boolean, drips?: { x: number, y: number, r: number, at: number, speed: number, stop?: number }[] } }} o
 */
export const glassPane = ({ el, front, back, wipe, state, bake = false }) => (THREE, tools) => {
  const t1 = textureOf(THREE, front), t2 = textureOf(THREE, back), tw = dataTexture(THREE, wipe);
  const drips = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0));
  const S = flatSheet(THREE, tools, {
    el, fragment: GLASS_FRAG, uniforms: {
      map: { value: t1 }, map2: { value: t2 }, wipe: { value: tw }, uMix: { value: 0 }, uOpen: { value: 0 }, uTime: { value: 0 },
      uFog: { value: colorOf(THREE, tools, '--color-paper-crease-light', '--color-gl-glint') }, uDrips: { value: drips },
    },
  });
  const now = () => (bake ? Infinity : performance.now());
  return {
    scene: S.stage.scene, camera: S.stage.camera,
    still: () => !state.dirty && (!state.openAt || performance.now() - state.openAt > 2600),
    update(t, dt, w, h, k, view) {
      const rect = bake ? { left: 0, top: 0, width: w, height: h } : el.getBoundingClientRect();
      S.fit(bake ? { left: 0, top: 0, width: w, height: h } : view, rect);
      if (state.dirty) { tw.needsUpdate = true; state.dirty = false; }
      S.U.uTime.value = t;
      S.U.uMix.value = state.mixAt ? ease((now() - state.mixAt) / 340) : 0;
      S.U.uOpen.value = state.openAt ? ease((now() - state.openAt) / 650) : 0;
      // 물방울: 닦인 가장자리에서 생겨 아래로 흘러요 (셰이더 좌표는 아래가 0)
      (state.drips ?? []).slice(0, 8).forEach((d, i) => {
        const age = Math.max(0, (now() - d.at) / 1000);
        // 물방울마다 멈추는 자리가 달라요 (도중에 다른 물방울을 만나 멈추듯)
        const fall = Math.min(rect.height * (d.stop ?? 0.5), d.speed * (age < 0.4 ? age * age * 1.25 : age - 0.2));
        const top = rect.height - d.y;
        drips[i].set(d.x, top, Math.max(2, top - fall), d.r);
      });
    },
    dispose() { t1.dispose(); t2.dispose(); tw.dispose(); },
  };
};

/* ───────── 비밀 잉크: UV 빛 웅덩이에서 잉크가 형광으로 빛나고, 시약은 젖은 자리에서 배어 나와요 ───────── */
const INK_FRAG = `uniform sampler2D map; uniform sampler2D secret; uniform sampler2D wet; uniform vec2 uPx; uniform vec3 uLight; uniform float uOn; uniform float uAll; uniform float uUv;
  uniform vec3 uViolet; uniform vec3 uGlow; uniform vec3 uStain; uniform vec3 uDye;
  varying vec2 vUv;
  float glowAt(vec2 uv) {
    vec2 r = 3.0 / uPx; float s = 0.0;
    for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) s += texture2D(secret, uv + vec2(float(i), float(j)) * r).a;
    return s / 25.0;
  }
  void main() {
    vec2 p = vUv * uPx;
    vec3 base = texture2D(map, vUv).rgb;
    float ink = texture2D(secret, vUv).a;
    vec3 c = base;
    if (uUv > 0.5) {
      // 어두운 방에서 비춘 UV 손전등: 가장자리가 부드러운 보라 빛 웅덩이 + 바깥 고리
      float d = length(p - uLight.xy) / uLight.z;
      float pool = max(uAll, uOn * (1.0 - smoothstep(0.55, 1.0, d)));
      float ring = uOn * (1.0 - uAll) * smoothstep(0.75, 0.9, d) * (1.0 - smoothstep(0.9, 1.05, d));
      vec3 dim = base * mix(1.0, 0.55, uOn * 0.85 + uAll * 0.15);
      vec3 lit = base * mix(vec3(1.0), uViolet, 0.45) * 0.78 + uViolet * 0.05;
      c = mix(dim, lit, pool) + uViolet * ring * 0.18;
      // 형광: 잉크가 스스로 빛나고 둘레로 번져요
      float halo = glowAt(vUv);
      c += uGlow * (halo * 0.8 + ink * 0.8) * pool;
    } else {
      // 시약: 젖은 곳은 어두워지고 광택이 돌며, 잉크가 갈색으로 배어 나와요
      vec2 px = 1.0 / uPx;
      float w = max(texture2D(wet, vUv).r, uAll);
      float fresh = texture2D(wet, vUv).g * (1.0 - uAll * 0.5);
      float wx = texture2D(wet, vUv + vec2(px.x * 2.0, 0.0)).r - texture2D(wet, vUv - vec2(px.x * 2.0, 0.0)).r;
      float wy = texture2D(wet, vUv + vec2(0.0, px.y * 2.0)).r - texture2D(wet, vUv - vec2(0.0, px.y * 2.0)).r;
      vec3 n = normalize(vec3(-wx * 3.0, -wy * 3.0, 1.0));
      vec3 H = normalize(vec3(-0.35, 0.5, 1.0) + vec3(0.0, 0.0, 1.0));
      float spec = pow(max(dot(n, H), 0.0), 60.0) * fresh;
      // 젖으면 살짝 어둡고, 마르는 가장자리엔 진한 테가 져요
      float rim = smoothstep(0.05, 0.3, w) * (1.0 - smoothstep(0.3, 0.7, w));
      c = base * (1.0 - 0.2 * w) * mix(vec3(1.0), uStain, 0.12 * w + 0.25 * rim);
      c = mix(c, uDye, ink * smoothstep(0.15, 0.6, w));
      c += vec3(spec) * 0.55;
    }
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    ${OUT}
  }`;
/**
 * @param {{ el: Element, paper: HTMLCanvasElement, secret: HTMLCanvasElement, wet: HTMLCanvasElement, tool: 'uv'|'reagent', state: { x: number, y: number, on: number, all: number, dirty?: boolean, moving?: boolean, drying?: boolean }, stains?: { px: number, py: number, r: number, at?: number }[], scale?: number }} o
 */
export const inkSheet = ({ el, paper, secret, wet, tool, state, stains = [], scale = 1 }) => (THREE, tools) => {
  const tp = textureOf(THREE, paper), ts = textureOf(THREE, secret), tw = dataTexture(THREE, wet);
  const S = flatSheet(THREE, tools, {
    el, fragment: INK_FRAG, uniforms: {
      map: { value: tp }, secret: { value: ts }, wet: { value: tw }, uLight: { value: new THREE.Vector3(0, 0, 90) },
      uOn: { value: 0 }, uAll: { value: 0 }, uUv: { value: tool === 'uv' ? 1 : 0 },
      uViolet: { value: colorOf(THREE, tools, '--color-ink-uv-glow', '--color-ink-uv') },
      uGlow: { value: colorOf(THREE, tools, '--color-ink-uv') },
      uStain: { value: colorOf(THREE, tools, '--color-paper-crease-dark', '--color-gl-dark') },
      uDye: { value: colorOf(THREE, tools, '--color-ink-reagent') },
    },
  });
  let on = 0, all = 0;
  return {
    scene: S.stage.scene, camera: S.stage.camera,
    still: () => !state.moving && !state.dirty && !state.drying && Math.abs(on - state.on) < 1e-3 && Math.abs(all - state.all) < 1e-3,
    update(t, dt, w, h, k, view) {
      const rect = el.getBoundingClientRect();
      S.fit(view, rect);
      state.moving = false;
      // 갓 바른 자국은 마르면서 광택이 줄어요
      if (state.dirty || state.drying) { state.drying = paintWet(wet, stains, scale); tw.needsUpdate = true; state.dirty = false; }
      on += (state.on - on) * Math.min(1, dt * 12);
      all += (state.all - all) * Math.min(1, dt * 3);
      S.U.uOn.value = on; S.U.uAll.value = all;
      S.U.uLight.value.set(state.x, rect.height - state.y, 90);
    },
    dispose() { tp.dispose(); ts.dispose(); tw.dispose(); },
  };
};

/**
 * 시약 자국을 물기 그림으로: 빨강 = 젖은 정도, 초록 = 갓 발라 번들거리는 정도 (4초면 마름).
 * @param {HTMLCanvasElement} canvas @param {{ px: number, py: number, r: number, at?: number }[]} stains @param {number} scale
 * @returns {boolean} 아직 번들거리는 자국이 있으면 true
 */
export function paintWet(canvas, stains, scale, now = performance.now()) {
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.globalCompositeOperation = 'lighter';
  let fresh = false;
  for (const t of stains) {
    const x = t.px * scale, y = t.py * scale, r = t.r * 1.1 * scale;
    const wet = g.createRadialGradient(x, y, r * 0.35, x, y, r);
    wet.addColorStop(0, 'red'); wet.addColorStop(1, 'transparent');
    g.globalAlpha = 1; g.fillStyle = wet; g.fillRect(x - r, y - r, r * 2, r * 2);
    const f = Math.max(0, 1 - (now - (t.at ?? 0)) / 4000);
    if (f > 0) {
      fresh = true;
      const gl = g.createRadialGradient(x, y, r * 0.2, x, y, r * 0.95);
      gl.addColorStop(0, 'lime'); gl.addColorStop(1, 'transparent');
      g.globalAlpha = f; g.fillStyle = gl; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  return fresh;
}

/* ───────── 검열 삭제: 매직 잉크는 두툼하고 번들거려요. 긁어낸 자리엔 잿빛 찌꺼기와 일어난 종이 결이 남아요 ───────── */
const REDACT_FRAG = `uniform sampler2D map; uniform sampler2D ink; uniform vec2 uPx; uniform float uTime; uniform vec3 uInk; uniform vec3 uGlint; uniform vec3 uResidue;
  varying vec2 vUv;
  float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec2 px = 1.0 / uPx; vec2 p = vUv * uPx;
    vec3 base = texture2D(map, vUv).rgb;
    float a = texture2D(ink, vUv).a;
    float ax = texture2D(ink, vUv + vec2(px.x, 0.0)).a - texture2D(ink, vUv - vec2(px.x, 0.0)).a;
    float ay = texture2D(ink, vUv + vec2(0.0, px.y)).a - texture2D(ink, vUv - vec2(0.0, px.y)).a;
    // 매직 붓질: 가로로 결이 나 있고, 잉크 가장자리는 도톰해요
    float streak = rnd(vec2(floor(p.y / 1.5), 3.0)) * 0.5 + rnd(vec2(floor(p.x / 40.0), floor(p.y / 3.0))) * 0.2;
    vec3 n = normalize(vec3(-ax * 1.5, -ay * 1.5 + (streak - 0.35) * 0.25, 1.0));
    vec3 L = normalize(vec3(cos(uTime * 0.4) * 0.6 - 0.2, 0.55, 0.9));
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    float spec = pow(max(dot(n, H), 0.0), 40.0);
    vec3 marker = uInk * (0.85 + 0.3 * streak) + uGlint * spec * 0.35;
    float solid = smoothstep(0.45, 0.7, a);
    // 긁다 만 곳: 잿빛 찌꺼기 + 종이 결이 일어나 거칠어요
    float scuff = smoothstep(0.02, 0.4, a) * (1.0 - solid);
    float fiber = rnd(floor(p / 1.2));
    vec3 paper = mix(base, uResidue, scuff * (0.45 + 0.35 * fiber));
    gl_FragColor = vec4(mix(paper, marker, solid), 1.0);
    ${OUT}
  }`;
/**
 * @param {{ el: Element, paper: HTMLCanvasElement, ink: HTMLCanvasElement, state: { dirty?: boolean, active?: boolean, compose?: (() => void) | null } }} o
 */
export const redactSheet = ({ el, paper, ink, state }) => (THREE, tools) => {
  const tp = textureOf(THREE, paper), ti = dataTexture(THREE, ink);
  const S = flatSheet(THREE, tools, {
    el, fragment: REDACT_FRAG, uniforms: {
      map: { value: tp }, ink: { value: ti }, uTime: { value: 0 },
      uInk: { value: colorOf(THREE, tools, '--color-redact-bar', '--color-gl-dark') },
      uGlint: { value: colorOf(THREE, tools, '--color-gl-glint') },
      uResidue: { value: colorOf(THREE, tools, '--color-gl-seam') },
    },
  });
  return {
    scene: S.stage.scene, camera: S.stage.camera,
    // 광택이 천천히 흘러서 늘 조금씩 움직여요 (화면 밖이면 안 그려요)
    still: () => !state.dirty && !state.active,
    update(t, dt, w, h, k, view) {
      S.fit(view);
      if (state.dirty || state.active) { state.compose?.(); ti.needsUpdate = true; state.dirty = false; }
      S.U.uTime.value = t;
    },
    dispose() { tp.dispose(); ti.dispose(); },
  };
};

/* ───────── 기록 비교: 위 기록지를 경계에서 두루마리처럼 말아 올려 아래 기록지를 보여 줘요 ───────── */
/** 말린 위 기록지의 점: x(경계에서 떨어진 거리 d)가 반지름 R 두루마리를 감아요 → [x 차이, 높이] */
export function rollPoint(d, R) {
  if (d <= 0) return [d, 0];
  const phi = d / R;
  const r = R * Math.max(0.35, 1 - 0.07 * phi / (2 * Math.PI)); // 안쪽으로 갈수록 조금씩 좁게 (겹쳐 감김)
  return [r * Math.sin(phi), r * (1 - Math.cos(phi))];
}
/**
 * @param {{ el: Element, top: HTMLCanvasElement, bottom: HTMLCanvasElement, split: () => number }} o
 * split(): 위 기록지(왼쪽)가 보이는 비율 0~1
 */
export const compareRoll = ({ el, top, bottom, split }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 20, 0.45);
  const tTop = textureOf(THREE, top), tBottom = textureOf(THREE, bottom);
  const backPaper = document.createElement('canvas');
  backPaper.width = top.width; backPaper.height = top.height;
  const bg = backPaper.getContext('2d');
  bg.fillStyle = cssVar('--color-paper-back') || cssVar('--color-paper'); bg.fillRect(0, 0, backPaper.width, backPaper.height);
  const tBack = textureOf(THREE, showThrough(backPaper, top, 0.1));
  const base = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), underMaterial(THREE, tBottom));
  const SEG = 90;
  const geo = new THREE.PlaneGeometry(1, 1, SEG, 1);
  const flat = Float32Array.from(geo.attributes.position.array);
  const front = new THREE.Mesh(geo, paperShine(THREE, tTop, THREE.FrontSide));
  const back = new THREE.Mesh(geo, paperShine(THREE, tBack, THREE.BackSide));
  stage.scene.add(base, front, back);
  const U = base.material.uniforms;
  let last = -1, lastKey = '';
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => split() === last,
    update(t, dt, w, h, k, view) {
      const rect = el.getBoundingClientRect();
      const P = stage.place(view, rect);
      const key = `${P.x},${P.y},${P.w}`;
      const s = split();
      base.position.set(P.x, P.y, 0); base.scale.set(P.w, P.h, 1);
      if (s === last && key === lastKey) return;
      last = s; lastKey = key;
      const R = 9 * P.s;
      const c = -P.w / 2 + s * P.w;
      const pos = geo.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        const x = flat[i] * P.w;
        const [dx, z] = rollPoint(x - c, R);
        pos[i] = P.x + (x <= c ? x : c + dx); pos[i + 1] = P.y + flat[i + 1] * P.h; pos[i + 2] = z + 0.0015;
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      U.uSize.value.set(P.w, P.h); U.uL.value = 60 * P.s;
      U.uN.value.set(1, 0); U.uC.value = c; U.uR.value = R; U.uK.value = 0.22;
    },
    dispose() { tTop.dispose(); tBottom.dispose(); tBack.dispose(); },
  };
};

/* ───────── 통장 정리: 통장이 기계에 빨려 들어가 줄마다 덜컥 올라가고, 인쇄 헤드가 글자를 탁탁 찍어요 ───────── */
/**
 * @param {{ el: Element, page: HTMLCanvasElement, state: { phase: 'in'|'print'|'out', at: number, head: { x: number, y: number } | null, hits: number, dirty?: boolean } }} o
 * page는 그리는 중에 바뀌어요 (새 글자를 찍을 때마다 그 줄만 다시 그려 dirty)
 */
export const passbookPrint = ({ el, page, state }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 20, 0.45);
  const tex = textureOf(THREE, page);
  const SEG = 24;
  const geo = new THREE.PlaneGeometry(1, 1, 1, SEG);
  const flat = Float32Array.from(geo.attributes.position.array);
  const book = new THREE.Mesh(geo, paperShine(THREE, tex, THREE.FrontSide, { transparent: false }));
  // 인쇄 헤드: 어두운 플라스틱 몸통 + 아래 리본 줄
  const dark = tokenRGBA(THREE, tools, '--color-gl-dark', '--color-text');
  const head = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshPhongMaterial({ color: dark.color, shininess: 50, specular: new THREE.Color(0.25, 0.25, 0.25) }));
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: dark.color.clone().multiplyScalar(0.6) }));
  stage.scene.add(book, ribbon, head);
  let shake = 0, hits = 0;
  return {
    scene: stage.scene, camera: stage.camera,
    update(t, dt, w, h, k, view) {
      const rect = el.getBoundingClientRect();
      const P = stage.place(view, rect);
      if (state.dirty) { tex.needsUpdate = true; state.dirty = false; }
      if (state.hits !== hits) { hits = state.hits; shake = 1; }
      shake = Math.max(0, shake - dt * 14);
      const age = (performance.now() - state.at) / 1000;
      // 들어갈 때: 살짝 빨려 올라가며 떨림 / 나올 때: 툭 밀려 나옴
      let lift = 0, tilt = 0;
      if (state.phase === 'in') { const q = ease(age / 0.5); lift = 0.06 * Math.sin(Math.PI * q); tilt = 0.02 * (1 - q); }
      if (state.phase === 'out') { const q = ease(age / 0.45); lift = 0.05 * Math.sin(Math.PI * q); }
      const jolt = shake * 0.6 * P.s * Math.sin(t * 90);
      const pos = geo.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        const fy = flat[i + 1];
        // 종이 통장은 제본 쪽(위)이 두껍고 아래로 갈수록 살짝 들려요
        const bulge = (0.5 - fy) * (0.5 - fy) * 3 * P.s + lift * P.h * (0.5 - fy);
        pos[i] = P.x + flat[i] * P.w; pos[i + 1] = P.y + fy * P.h + jolt; pos[i + 2] = bulge;
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      book.rotation.x = tilt;
      const on = state.phase === 'print' && state.head;
      head.visible = ribbon.visible = Boolean(on);
      if (on) {
        const hx = P.x - P.w / 2 + state.head.x * P.s, hy = P.y + P.h / 2 - state.head.y * P.s;
        const hw = 16 * P.s, hh = 22 * P.s;
        head.scale.set(hw, hh, 9 * P.s);
        head.position.set(hx + hw / 2, hy + shake * 0.8 * P.s, 8 * P.s + (1 - shake) * 1.5 * P.s);
        ribbon.scale.set(P.w * 0.96, 3 * P.s, 1.5 * P.s);
        ribbon.position.set(P.x, hy - hh / 2 - 1.5 * P.s, 4 * P.s);
      }
    },
    dispose() { tex.dispose(); },
  };
};

/* ───────── 끝난 3D 모습을 그림 한 장으로 구워 DOM 자리에 두기 (벽보·김 서린 유리) ───────── */
/**
 * layer(절대 위치 span)의 배경으로 넣어요. 글자는 DOM에 그대로 남아 읽어 주기·복사가 돼요.
 * @param {HTMLElement} target 크기 기준 요소 @param {HTMLElement} layer @param {(THREE: any, tools: any) => any} make @param {number} pad
 */
export function bakeLayer(target, layer, make, pad = 0) {
  const w = (target.offsetWidth || 1) + pad * 2, h = (target.offsetHeight || 1) + pad * 2;
  const image = bakeGl(make, w, h);
  if (!image) return false;
  layer.style.setProperty('--p3-img', `url(${image.toDataURL('image/png')})`);
  layer.style.setProperty('--p3-pad', `${pad}px`);
  return true;
}

export { mirrored };

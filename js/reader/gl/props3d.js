// 3D 5단계: 주사위 · 잠금장치 다이얼 · 손전등
// 원래 DOM이 단추·키보드·읽어 주기·판정을 그대로 맡고, three.js는 그 위에 진짜 물건(굴러가는 주사위, 돌아가는 숫자 바퀴,
// 열리는 자물쇠, 벽을 비추는 불빛)을 그려요. 색은 전부 토큰(tokens.css)에서 읽어요.
import { bakeGl } from './runtime.js?v=fxs2';
import { clamp, ease, cssVar, paperStage, textureOf, softShadow, colorOf } from './paper3d.js?v=fxs2';

/* ───────── 공통: 모서리가 둥근 상자 ───────── */
/**
 * 상자 꼭짓점을 안쪽 상자에서 반지름 r만큼만 떨어지게 당겨 둥근 모서리를 만들어요. 면마다 재질(그림)은 BoxGeometry 순서 그대로
 * (+x, -x, +y, -y, +z, -z).
 */
export function roundedBox(THREE, w, h, d, r, seg = 10) {
  const geo = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const v = new THREE.Vector3(), inner = new THREE.Vector3();
  const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    inner.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz));
    v.sub(inner);
    if (v.lengthSq() > 1e-12) {
      v.setLength(r);
      nor.setXYZ(i, v.x / r, v.y / r, v.z / r);
    }
    v.add(inner);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  return geo;
}
const since = (at) => (performance.now() - at) / 1000;

/* ───────── 주사위: 상아색 주사위가 던져져 튀고 구르다 멈춰요 ───────── */
/** 면 번호 배치 (마주 보는 면의 합 = 7). BoxGeometry 면 순서: +x, -x, +y, -y, +z(위, 카메라 쪽), -z */
export const DIE_FACES = Object.freeze([3, 4, 2, 5, 1, 6]);
/** 눈 자리 (0~1) */
export const PIPS = Object.freeze({
  1: [[0.5, 0.5]],
  2: [[0.27, 0.27], [0.73, 0.73]],
  3: [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]],
  4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
  5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
  6: [[0.27, 0.25], [0.73, 0.25], [0.27, 0.5], [0.73, 0.5], [0.27, 0.75], [0.73, 0.75]],
});
function dieFace(n) {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = cssVar('--color-dice-body');
  g.fillRect(0, 0, S, S);
  const pip = cssVar('--color-dice-pip');
  const r = n === 1 ? 15 : 11;
  for (const [x, y] of PIPS[n]) {
    // 파인 눈: 가장자리는 진하고 가운데는 살짝 밝게
    g.fillStyle = pip;
    g.beginPath(); g.arc(x * S, y * S, r, 0, Math.PI * 2); g.fill();
    g.save(); g.globalAlpha = 0.25; g.fillStyle = cssVar('--color-gl-glint');
    g.beginPath(); g.arc(x * S + r * 0.25, y * S + r * 0.3, r * 0.55, 0, Math.PI * 2); g.fill(); g.restore();
  }
  return c;
}
/** 위(카메라 쪽)로 face가 오게 하는 회전 */
export function faceUp(THREE, face, yaw = 0) {
  const idx = DIE_FACES.indexOf(face);
  const normals = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const from = new THREE.Vector3(...normals[Math.max(0, idx)]);
  const q = new THREE.Quaternion().setFromUnitVectors(from, new THREE.Vector3(0, 0, 1));
  return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), yaw).multiply(q);
}
/** 굴림 시간 τ(초) / 전체 T일 때 높이 비율 (튀어 오르며 줄어들고, 끝엔 0) */
export function bounceHeight(u) {
  if (u >= 1) return 0;
  return Math.exp(-4.2 * u) * Math.abs(Math.cos(Math.PI * u * 3.4)) * (1 - u);
}
/**
 * @param {{ el: HTMLElement, face: number, state: { at: number }, bake?: 'idle'|'final'|null, T?: number, yaw?: number }} o
 * yaw: 멈춘 주사위가 돌아가 있는 각도 (굴림 끝과 구운 그림이 똑같게 같은 값을 넘겨요)
 * bake: 'idle' = 굴리기 전 비스듬히 놓인 모습, 'final' = 굴린 뒤 face가 위로 놓인 모습
 */
export const diceRoll = ({ el, face, state, bake = null, T = 1.25, yaw = 0.3 }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 22, 0.5);
  const mats = DIE_FACES.map((n) => new THREE.MeshPhysicalMaterial({
    map: textureOf(THREE, dieFace(n)), roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25,
  }));
  const die = new THREE.Mesh(roundedBox(THREE, 1, 1, 1, 0.16), mats);
  const shadow = softShadow(THREE);
  stage.scene.add(shadow, die);
  const final = faceUp(THREE, face, yaw);
  const idle = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55, 0.62, 0.2));
  const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() * 0.3).normalize();
  const spin = new THREE.Quaternion();
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => Boolean(bake) || since(state.at) > T + 0.05,
    update(t, dt, w, h, k, view) {
      const rect = bake ? { left: 0, top: 0, width: w, height: h } : el.getBoundingClientRect();
      const P = stage.place(bake ? rect : view, rect);
      const S = Math.min(P.w, P.h) * (bake ? 0.62 : 0.86);
      const u = bake ? 1 : clamp(since(state.at) / T, 0, 1);
      const e = 1 - Math.pow(1 - u, 2.2);
      // 왼쪽 위에서 던져져 오른쪽으로 굴러와 멈춰요
      const x = P.x - (1 - e) * 4.2 * S, y = P.y + (1 - e) * 1.2 * S;
      const lift = bake ? 0 : bounceHeight(u) * 2.6 * S;
      die.scale.setScalar(S);
      die.position.set(x, y, S / 2 + lift);
      if (bake === 'idle') die.quaternion.copy(idle);
      else {
        spin.setFromAxisAngle(axis, 5 * Math.PI * Math.pow(1 - u, 2));
        die.quaternion.copy(spin).multiply(final);
      }
      shadow.position.set(x + 0.18 * S + lift * 0.4, y - 0.22 * S - lift * 0.55, -0.01);
      shadow.scale.set(S * (1.7 + lift / S * 0.5), S * (1.7 + lift / S * 0.5), 1);
      shadow.material.opacity = 0.75 - clamp(lift / (3 * S), 0, 0.5);
    },
    dispose() { for (const m of mats) m.map.dispose(); },
  };
};
/** 주사위 한 장면을 그림으로 구워 el 배경으로 (글자는 그대로 남아요) */
export function bakeDie(el, face, mode, yaw = 0.3) {
  const w = el.offsetWidth || 1, h = el.offsetHeight || 1;
  const image = bakeGl(diceRoll({ el, face, state: { at: 0 }, bake: mode, yaw }), w, h);
  if (!image) return false;
  el.style.setProperty('--p3-img', `url(${image.toDataURL('image/png')})`);
  return true;
}

/* ───────── 잠금장치 다이얼: 숫자가 새겨진 원통이 돌아가고, 맞으면 3D 자물쇠 고리가 튀어 열려요 ───────── */
/** 숫자 원통 그림: 둘레를 따라 0~9 (원통에 감으면 똑바로 읽히게 돌려 써요) */
function drumTexture(font) {
  const W = 1024, H = 128;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = cssVar('--color-lock-slot-bg');
  g.fillRect(0, 0, W, H);
  // 칸 사이 홈
  g.fillStyle = cssVar('--color-lock-slot-line');
  for (let n = 0; n <= 10; n++) g.fillRect(n * W / 10 - 1, 0, 2, H);
  g.fillStyle = cssVar('--color-lock-slot-text');
  g.font = `800 64px ${font}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let n = 0; n < 10; n++) {
    g.save();
    g.translate((n + 0.5) * W / 10, H / 2);
    g.rotate(-Math.PI / 2);
    g.fillText(String(n), 0, 4);
    g.restore();
  }
  return c;
}
/** 자물쇠 고리: 반원 + 다리 둘 */
function shackleMesh(THREE, mat) {
  const group = new THREE.Group();
  const arc = new THREE.Mesh(new THREE.TorusGeometry(1, 0.26, 12, 28, Math.PI), mat);
  const legGeo = new THREE.CylinderGeometry(0.26, 0.26, 1, 12);
  const left = new THREE.Mesh(legGeo, mat), right = new THREE.Mesh(legGeo, mat);
  left.position.set(-1, -0.5, 0); right.position.set(1, -0.5, 0);
  group.add(arc, left, right);
  return group;
}
/**
 * @param {{ wheels: HTMLElement[], icon: HTMLElement|null, values: number[], state: { lock: 'locked'|'open'|'jam', at: number }, font: string }} o
 * values: 바퀴마다 지금 숫자 (돌린 만큼 계속 커지거나 작아지는 수: 9에서 올리면 10 → 화면엔 0)
 */
export const dialLock = ({ wheels, icon, values, state, font }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 20, 0.5);
  const tex = textureOf(THREE, drumTexture(font));
  const face = new THREE.MeshPhongMaterial({ map: tex, shininess: 30, specular: new THREE.Color(0.12, 0.12, 0.12) });
  const metal = new THREE.MeshPhysicalMaterial({ color: colorOf(THREE, tools, '--color-lock-metal'), metalness: 0.85, roughness: 0.32 });
  const drums = wheels.map(() => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40, 1, false), [face, metal, metal]);
    m.geometry.rotateZ(-Math.PI / 2); // 축이 가로
    stage.scene.add(m);
    return { m, shown: 0 };
  });
  // 자물쇠
  let lock = null;
  if (icon) {
    const bodyMat = new THREE.MeshPhysicalMaterial({ color: colorOf(THREE, tools, '--color-lock-body'), metalness: 0.55, roughness: 0.38, clearcoat: 0.4 });
    const body = new THREE.Mesh(roundedBox(THREE, 1, 0.66, 0.34, 0.12, 6), bodyMat);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.075, 18), new THREE.MeshBasicMaterial({ color: colorOf(THREE, tools, '--color-lock-slot-bg') }));
    const slot = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.14), hole.material);
    const shackle = shackleMesh(THREE, metal);
    const pivot = new THREE.Group(); // 오른쪽 다리를 축으로 돌아 열려요
    pivot.add(shackle);
    const group = new THREE.Group();
    group.add(body, hole, slot, pivot);
    const shadow = softShadow(THREE);
    stage.scene.add(shadow, group);
    lock = { group, body, hole, slot, pivot, shackle, shadow, bodyMat };
  }
  const settled = () => drums.every((d, i) => Math.abs(values[i] - d.shown) < 1e-3);
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => settled() && since(state.at) > 1,
    update(t, dt, w, h, k, view) {
      wheels.forEach((el, i) => {
        const D = drums[i];
        const r = el.getBoundingClientRect();
        // 바퀴 창 안쪽 (테두리 2px 안)
        const P = stage.place(view, { left: r.left + 3, top: r.top + 3, width: r.width - 6, height: r.height - 6 });
        // 돌린 쪽으로 빨리 따라가다 딸깍 멈춰요 (살짝 넘쳤다 돌아옴)
        const goal = values[i];
        const gap = goal - D.shown;
        D.shown = Math.abs(gap) < 1e-3 ? goal : D.shown + gap * Math.min(1, dt * 16);
        const R = P.h * 0.5;
        D.m.scale.set(P.w, R, R);
        D.m.position.set(P.x, P.y, -R * 0.35);
        D.m.rotation.x = -2 * Math.PI * (D.shown + 0.5) / 10;
      });
      if (lock) {
        const r = icon.getBoundingClientRect();
        const P = stage.place(view, r);
        const S = P.w; // 자물쇠 몸 너비
        const tau = since(state.at);
        const L = lock;
        L.group.position.set(P.x, P.y - P.h * 0.5 + S * 0.33, 0);
        L.group.scale.setScalar(S);
        L.hole.position.set(0, 0.05, 0.171); L.slot.position.set(0, -0.04, 0.171);
        // 고리: 몸 위에 꽂혀 있다가, 열리면 위로 튀어 오르며 오른쪽 다리를 축으로 돌아요
        const open = state.lock === 'open' ? clamp(tau / 0.5, 0, 1) : 0;
        const pop = state.lock === 'open' ? (1 - Math.pow(1 - open, 3)) + Math.sin(open * Math.PI) * 0.12 : 0;
        L.shackle.scale.setScalar(0.3);
        L.shackle.position.set(-0.3, 0, 0);
        L.pivot.position.set(0.3, 0.33 + 0.18 + pop * 0.16, 0);
        L.pivot.rotation.y = -pop * 1.05;
        // 틀리면(막힘) 살짝 덜컹
        const jam = state.lock === 'jam' ? Math.exp(-tau * 6) * Math.sin(tau * 40) * 0.08 : 0;
        L.group.rotation.set(0.32, -0.38 + jam, jam * 0.5);
        L.shadow.position.set(P.x + S * 0.12, P.y - P.h * 0.5 + S * 0.05, -0.02);
        L.shadow.scale.set(S * 1.5, S * 0.5, 1);
      }
    },
    dispose() { tex.dispose(); },
  };
};

/* ───────── 손전등: 어두운 방 벽(회벽 결)을 불빛이 비추고, 빛줄기 속에 먼지가 떠다녀요 ───────── */
const FLASH_VERT = `varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FLASH_FRAG = `uniform sampler2D map; uniform vec2 uSize, uLight; uniform float uR, uOn, uDanger, uT, uFlash;
  uniform vec3 uNight, uGlow, uWarn; uniform float uGlowA;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float plaster(vec2 p) { return noise(p * 0.09) * 0.6 + noise(p * 0.23) * 0.3 + noise(p * 0.61) * 0.1; }
  void main() {
    vec4 t = texture2D(map, vUv);
    if (t.a < 0.5) discard;
    vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uSize;
    // 회벽 결: 높이 지도의 기울기로 면 방향을 만들어요
    float e = 1.5;
    float hx = plaster(p + vec2(e, 0.0)) - plaster(p - vec2(e, 0.0));
    float hy = plaster(p + vec2(0.0, e)) - plaster(p - vec2(0.0, e));
    vec3 n = normalize(vec3(-hx * 1.1, hy * 1.1, 1.0));
    // 불빛: 벽 앞 높이 H에 떠 있는 빛 + 손전등 반사경의 둥근 가장자리
    float H = uR * 2.2;
    vec2 d = p - uLight;
    float r = length(d);
    vec3 L = normalize(vec3(-d.x, d.y, H));
    float diffuse = max(dot(n, L), 0.0);
    float spot = smoothstep(uR * 1.3, uR * 0.5, r);
    float hot = smoothstep(uR * 0.55, 0.0, r) * 0.18;
    float halo = exp(-r / (uR * 2.6)) * 0.12;
    float light = (spot * (0.7 + hot) * diffuse * 1.1 + halo) * uOn;
    vec3 lamp = mix(vec3(1.0), uGlow, uGlowA);
    vec3 col = uNight + t.rgb * lamp * light;
    // 빛줄기 속 먼지: 천천히 떠다니는 작은 점 (빛 안에서만 보여요)
    vec2 q = (p + vec2(uT * 7.0, -uT * 4.0)) / 16.0;
    vec2 cell = floor(q);
    vec2 jitter = vec2(hash(cell), hash(cell + 7.3));
    float speck = smoothstep(0.09, 0.0, length(fract(q) - jitter)) * step(0.82, hash(cell + 3.1));
    col += lamp * speck * spot * uOn * 0.55;
    // 보면 안 되는 것 가까이: 불빛 가장자리가 붉게
    float ring = smoothstep(uR * 0.95, uR * 1.2, r) * smoothstep(uR * 1.6, uR * 1.2, r);
    col = mix(col, uWarn, ring * uDanger * uOn * 0.45);
    col = mix(col, vec3(1.0), uFlash);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;
/**
 * @param {{ room: HTMLElement, box: HTMLElement, wall: HTMLCanvasElement }} o
 * 불빛 자리·켜짐·위험은 원래 DOM이 정하는 값(--lx, --ly, .lit, .danger)을 그대로 읽어요.
 */
export const flashWall = ({ room, box, wall }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 20, 0.4);
  const tex = textureOf(THREE, wall);
  const tone = (name, fallback) => { const [r, g, b, a] = tools.cssColor(cssVar(name) || cssVar(fallback)); return [new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace), a ?? 1]; };
  const roomVar = (name) => getComputedStyle(room).getPropertyValue(name).trim();
  const [night] = tone('--color-dark-room', '--color-gl-dark');
  const [warn] = tone('--color-flash-warn', '--color-danger');
  const glowRaw = roomVar('--fl-glow');
  const [glow, glowA] = glowRaw ? (() => { const [r, g, b, a] = tools.cssColor(glowRaw); return [new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace), a ?? 1]; })() : [new THREE.Color(1, 0.95, 0.85), 0.5];
  const nightRaw = roomVar('--color-dark-room');
  if (nightRaw) { const [r, g, b] = tools.cssColor(nightRaw); night.setRGB(r, g, b, THREE.SRGBColorSpace); }
  const U = {
    map: { value: tex }, uSize: { value: new THREE.Vector2(1, 1) }, uLight: { value: new THREE.Vector2(0, 0) },
    uR: { value: 44 }, uOn: { value: 0 }, uDanger: { value: 0 }, uT: { value: 0 }, uFlash: { value: 0 },
    uNight: { value: night }, uGlow: { value: glow }, uGlowA: { value: glowA }, uWarn: { value: warn },
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: U, vertexShader: FLASH_VERT, fragmentShader: FLASH_FRAG }));
  stage.scene.add(mesh);
  let on = 0, danger = 0, flashAt = 0;
  const lit = () => room.classList.contains('lit');
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => !lit() && on < 1e-3 && !(flashAt && performance.now() - flashAt < 700),
    update(t, dt, w, h, k, view) {
      const rect = room.getBoundingClientRect();
      const P = stage.place(view, rect);
      mesh.position.set(P.x, P.y, 0); mesh.scale.set(P.w, P.h, 1);
      U.uSize.value.set(rect.width, rect.height);
      const lx = parseFloat(room.style.getPropertyValue('--lx')), ly = parseFloat(room.style.getPropertyValue('--ly'));
      if (Number.isFinite(lx) && Number.isFinite(ly)) U.uLight.value.set(lx, ly);
      U.uR.value = parseFloat(roomVar('--fl-r')) || 44;
      // 불빛은 켜질 때 살짝 깜빡이며 들어오고, 끌 때는 빨리 어두워져요
      on += ((lit() ? 1 : 0) - on) * Math.min(1, dt * (lit() ? 9 : 14));
      danger += ((room.classList.contains('danger') ? 1 : 0) - danger) * Math.min(1, dt * 10);
      U.uOn.value = on * (lit() && on < 0.9 ? 0.85 + 0.15 * Math.sin(t * 60) : 1);
      U.uDanger.value = danger;
      U.uT.value = t;
      if (box.classList.contains('flash') && !flashAt) flashAt = performance.now();
      U.uFlash.value = flashAt ? Math.exp(-(performance.now() - flashAt) / 180) : 0;
    },
    dispose() { tex.dispose(); },
  };
};
export { ease };

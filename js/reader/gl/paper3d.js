// 종이 소품을 진짜 종이처럼: 두께·빛·그림자·주름이 있는 three.js 종이를 원래 소품 위에 겹쳐 그려요.
// - 글자·단추·손동작·저장은 원래 DOM 그대로예요 (화면 읽기 프로그램도 그대로). DOM은 안 보이게만 두고 자리를 잡아요.
// - DOM 글자는 글자마다 실제 위치(Range)를 읽어 종이 그림에 똑같이 옮겨 그려요.
// - 움직임이 끝나면 3D를 내리고 DOM을 다시 보여 줘요. 주름처럼 남아야 할 그늘은 그림으로 구워 DOM 위에 곱해요.
// 색은 모두 tokens.css 변수(계산된 스타일)에서 읽어요.
import { glReady, playGl, bakeGl } from './runtime.js?v=gl10';

const reduceMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
/** 3D 종이를 써도 되는지: three.js 준비됨 + 움직임 줄이기 아님 + 바로 보여 주기 아님 */
export const paper3dOk = (ctx) => Boolean(glReady() && !ctx.instant && !ctx.reduceMotion && !reduceMotion());

const ease = (x) => { const e = Math.min(1, Math.max(0, x)); return e * e * (3 - 2 * e); };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const cssVar = (name) => getComputedStyle(document.body ?? document.documentElement).getPropertyValue(name).trim();
/** 작가 편집기 미리보기 칸처럼 그 칸 안에만 보여야 할 때의 칸 */
export const clipOf = (ctx) => ctx.cinematicScroller ?? (ctx.insideScroller ? ctx.stage?.parentElement : null) ?? null;

/**
 * 종이 3D를 틀어요 (끝 시간 없음: 다 쓰면 remove). 어떤 이유로든 멈추면 onEnd로 DOM을 되돌려요.
 * @returns {{ remove(): void } | null}
 */
export function play3d(make, frame, onEnd) {
  let ended = false;
  return playGl((THREE, tools) => {
    const fx = make(THREE, tools);
    const dispose = fx.dispose;
    fx.dispose = () => { dispose?.(); if (!ended) { ended = true; onEnd?.(); } };
    return fx;
  }, Infinity, frame);
}

/** 글꼴이 준비된 다음 프레임에 (캔버스에 같은 글꼴로 옮겨 그리려고) */
export const afterFonts = (fn) => {
  const go = () => requestAnimationFrame(() => fn());
  const ready = globalThis.document?.fonts?.ready;
  if (ready) ready.then(go, go); else go();
};

/* ───────── DOM → 종이 그림 ───────── */
/**
 * root 안의 글자를 실제 자리 그대로 캔버스에 옮겨 그려요.
 * @param {Element} root
 * @param {{ paper?: string, decorate?: (g: CanvasRenderingContext2D, w: number, h: number) => void, grain?: boolean, ink?: boolean, scale?: number }} [opts]
 */
export function paintDom(root, opts = {}) {
  const rect = root.getBoundingClientRect();
  const scale = opts.scale ?? Math.min(2, Math.max(1.5, globalThis.devicePixelRatio || 1));
  const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
  const g = c.getContext('2d');
  g.scale(scale, scale);
  const bg = getComputedStyle(root).backgroundColor;
  g.fillStyle = opts.paper ?? (bg && !/^rgba\(.*,\s*0\)$|^transparent$/.test(bg) ? bg : cssVar('--color-paper'));
  if (opts.paper !== 'transparent') g.fillRect(0, 0, w, h);
  if (opts.grain !== false && opts.paper !== 'transparent') grain(g, w, h);
  opts.decorate?.(g, w, h);
  if (opts.ink === false) return c;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || parent.closest('[hidden], [data-p3-skip]')) continue;
    const cs = getComputedStyle(parent);
    g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    g.fillStyle = cs.color;
    g.textBaseline = 'alphabetic';
    const text = node.data;
    for (let i = 0; i < text.length;) {
      const ch = String.fromCodePoint(text.codePointAt(i));
      range.setStart(node, i); range.setEnd(node, i + ch.length);
      i += ch.length;
      if (!ch.trim()) continue;
      const r = range.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const m = g.measureText(ch);
      const asc = m.fontBoundingBoxAscent ?? parseFloat(cs.fontSize) * 0.88;
      const desc = m.fontBoundingBoxDescent ?? parseFloat(cs.fontSize) * 0.24;
      g.fillText(ch, r.left - rect.left + (r.width - m.width) / 2, r.top - rect.top + (r.height - asc - desc) / 2 + asc);
    }
  }
  return c;
}
/** 종이 결: 아주 옅은 섬유 점 */
function grain(g, w, h) {
  const ink = cssVar('--color-paper-ink') || cssVar('--color-text');
  const light = cssVar('--color-gl-glint');
  g.save();
  for (let i = 0; i < (w * h) / 90; i++) {
    g.globalAlpha = 0.025 + Math.random() * 0.03;
    g.fillStyle = Math.random() < 0.5 ? ink : light;
    g.fillRect(Math.random() * w, Math.random() * h, 0.6 + Math.random() * 1.4, 0.6 + Math.random() * 0.8);
  }
  g.restore();
}
/** 뒷면에 앞면 잉크가 옅게 비치게 (뒷면은 뒤에서 보니까 저절로 좌우가 뒤집혀 보여요) */
export function showThrough(base, front, alpha = 0.1) {
  const c = document.createElement('canvas');
  c.width = base.width; c.height = base.height;
  const g = c.getContext('2d');
  g.drawImage(base, 0, 0);
  g.globalAlpha = alpha; g.drawImage(front, 0, 0, c.width, c.height);
  return c;
}
/** 좌우 뒤집은 그림 (뒤집힌 면에서 바로 읽히게) */
export function mirrored(source) {
  const c = document.createElement('canvas');
  c.width = source.width; c.height = source.height;
  const g = c.getContext('2d');
  g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(source, 0, 0);
  return c;
}

/* ───────── 그릴 자리: 소품 둘레에 여유를 두고, 위쪽 제목 바·미리보기 칸 밖으로는 안 나가게 ───────── */
/**
 * @param {Element} el
 * @param {{ l?: number, r?: number, t?: number, b?: number }} pad
 * @param {Element|null} [clipEl]
 */
export function frameOf(el, pad, clipEl = null) {
  const p = { l: 30, r: 30, t: 30, b: 30, ...pad };
  return {
    get isConnected() { return el.isConnected; },
    getBoundingClientRect() {
      const r = el.getBoundingClientRect();
      return { left: r.left - p.l, top: r.top - p.t, width: r.width + p.l + p.r, height: r.height + p.t + p.b };
    },
    clipRect() {
      const area = clipEl?.getBoundingClientRect() ?? { left: 0, top: 0, width: innerWidth, height: innerHeight };
      const bar = clipEl ? null : el.ownerDocument.querySelector('.reader-head');
      const barBottom = bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
      const top = Math.max(area.top, barBottom);
      return { left: area.left, top, width: area.width, height: area.top + area.height - top };
    },
  };
}

/* ───────── 공통 무대: z=0 평면이 그릴 자리에 픽셀 그대로 맞는 원근 카메라 + 종이 조명 ───────── */
function paperStage(THREE, tools, fov = 24, KEY = 0.36) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 50);
  const dist = 1 / Math.tan((fov * Math.PI) / 360);
  camera.position.set(0, 0, dist);
  const white = new THREE.Color(1, 1, 1);
  // 평평한 종이가 원래 종이 색 그대로 보이게 (환경광 + 왼쪽 위 빛 = 1)
  const L = new THREE.Vector3(-0.42, 0.58, 1).normalize();
  const key = new THREE.DirectionalLight(white, Math.PI * KEY);
  key.position.copy(L);
  scene.add(new THREE.AmbientLight(white, Math.PI * (1 - KEY * L.z)), key);
  let asp = 0;
  return {
    scene, camera,
    /** 그릴 자리(view)에 맞추고, 소품 자리(rect)를 세계 좌표로: 가운데 x, y와 크기 w, h */
    place(view, rect) {
      const a = view.width / view.height;
      if (Math.abs(a - asp) > 1e-5) { asp = a; camera.aspect = a; camera.updateProjectionMatrix(); }
      const s = 2 / view.height;
      return {
        s,
        x: (rect.left + rect.width / 2 - (view.left + view.width / 2)) * s,
        y: -(rect.top + rect.height / 2 - (view.top + view.height / 2)) * s,
        w: rect.width * s, h: rect.height * s,
      };
    },
  };
}
const textureOf = (THREE, canvas) => {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
};
/** 종이 아래 깔리는 부드러운 그림자 */
function softShadow(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  const shade = cssVar('--color-paper-shadow') || cssVar('--color-gl-dark');
  grad.addColorStop(0, shade); grad.addColorStop(1, 'transparent');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: tex, depthWrite: false, depthTest: false,
    // 투명 목록이 아니라 불투명 목록에서 맨 먼저 그려야 종이 아래에 깔려요 → 섞기는 직접 지정
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  }));
  mesh.renderOrder = -1;
  return mesh;
}
/** 토큰 색 → three.js 색 (새 CSS 색 문법도 캔버스로 읽어요) */
const colorOf = (THREE, tools, name, fallback = '--color-paper') => {
  const [r, g, b] = tools.cssColor(cssVar(name) || cssVar(fallback));
  return new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
};
const lambert = (THREE, map, extra = {}) => new THREE.MeshLambertMaterial({ map, side: THREE.FrontSide, ...extra });

/* ───────── 구겨진 종이 ───────── */
/** 주름(접힌 선)들: 선을 따라 V자로 꺾여서 면이 생겨요 */
function creaseField(count = 11) {
  // 접힌 선 묶음: 방향마다 일정한 간격으로 산·골이 번갈아 (삼각파) → 여러 방향이 겹쳐 구겨진 면이 생겨요
  const creases = [];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI;
    creases.push({ nx: Math.cos(a), ny: Math.sin(a), period: 0.16 + Math.random() * 0.42, phase: Math.random(), amp: (0.5 + Math.random() * 0.8) * (Math.random() < 0.5 ? -1 : 1) });
  }
  return creases;
}
/** 꼭짓점마다 주름 높이 (평균 0, 크기 1 정도로 맞춰요) */
function creaseHeights(flat, creases) {
  const n = flat.length / 3;
  const f = new Float32Array(n);
  let sum = 0, sq = 0;
  for (let i = 0; i < n; i++) {
    const x = flat[i * 3], y = flat[i * 3 + 1];
    let z = 0;
    for (const c of creases) {
      const d = (x * c.nx + y * c.ny) / c.period + c.phase;
      z += c.amp * c.period * (Math.abs(d - Math.floor(d) - 0.5) - 0.25);
    }
    f[i] = z; sum += z; sq += z * z;
  }
  const mean = sum / n, sd = Math.sqrt(Math.max(1e-9, sq / n - mean * mean));
  for (let i = 0; i < n; i++) f[i] = (f[i] - mean) / sd;
  return f;
}
export { creaseField };
/**
 * paper: 빈 종이 그림, ink: 글씨만 (배경 투명). 글씨는 종이가 펴질수록 드러나요 (안쪽에 쓴 글이라서).
 * @param {{ el: Element, paper: HTMLCanvasElement, ink?: HTMLCanvasElement|null, state: { p: number, dx: number, dy: number, moving?: boolean }, creases?: any[], bake?: boolean }} opts
 */
export const crumpleSheet = ({ el, paper, ink = null, state, creases = creaseField(), bake = false }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 20, 0.5);
  const SEG = 44;
  const geo = new THREE.PlaneGeometry(1, 1, SEG, SEG);
  const flat = Float32Array.from(geo.attributes.position.array);
  const tex = textureOf(THREE, paper);
  const sheet = new THREE.Mesh(geo, lambert(THREE, tex, { side: THREE.DoubleSide, flatShading: true }));
  const inkTex = ink ? textureOf(THREE, ink) : null;
  const inkLayer = ink ? new THREE.Mesh(geo, lambert(THREE, inkTex, { side: THREE.FrontSide, flatShading: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })) : null;
  const shadow = softShadow(THREE);
  stage.scene.add(shadow, sheet);
  if (inkLayer) { inkLayer.renderOrder = 1; stage.scene.add(inkLayer); }
  // 꼭짓점마다: 구겨진 뭉치에서 얼마나 안쪽으로 말려 들어가는지 (가장자리가 불규칙하게)
  const wad = new Float32Array(flat.length / 3);
  const lobes = Array.from({ length: 5 }, () => [Math.random() * 6.28, 0.02 + Math.random() * 0.05]);
  for (let i = 0; i < wad.length; i++) {
    const x = flat[i * 3], y = flat[i * 3 + 1];
    const ang = Math.atan2(y, x);
    wad[i] = 0.5 + lobes.reduce((s, [ph, a], k) => s + Math.sin(ang * (k + 2) + ph) * a, 0);
  }
  const relief = creaseHeights(flat, creases);
  let shown = state.p;
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => Math.abs(state.p - shown) < 1e-3 && !state.moving,
    update(t, dt, w, h, k, view) {
      const rect = bake ? { left: 0, top: 0, width: w, height: h } : el.getBoundingClientRect();
      const v = bake ? rect : view;
      const P = stage.place(v, rect);
      const goal = state.p;
      shown = bake ? goal : shown + (goal - shown) * Math.min(1, dt * (state.moving ? 30 : 7));
      const p = clamp(shown, 0, 1);
      const open = ease(p);
      const squeeze = 1 - open;
      // 주름 깊이: 뭉쳐 있을 땐 깊고, 다 펴도 아주 살짝 남아요
      const depth = 0.006 + 0.13 * Math.pow(1 - p, 1.2);
      // 뭉치는 길쭉하지 않고 둥글게: 가로를 더 많이 오므려요
      const sx = 1 - squeeze * 0.62 * clamp(1 - P.h / P.w, 0, 1), sy = 1 + squeeze * 0.12;
      const pos = geo.attributes.position.array;
      for (let i = 0; i < wad.length; i++) {
        const x = flat[i * 3], y = flat[i * 3 + 1];
        const r = Math.hypot(x, y);
        // 뭉치: 가장자리일수록 더 안으로 말려 들어가고, 가운데가 공처럼 솟아요
        const pull = 1 - squeeze * (1 - wad[i]) * Math.min(1, r * 1.8);
        pos[i * 3] = x * pull * sx * P.w;
        pos[i * 3 + 1] = y * pull * sy * P.h;
        pos[i * 3 + 2] = (relief[i] * depth + squeeze * Math.max(0, 0.75 - r) * 0.3) * P.w;
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
      const tug = (d) => clamp(d * 0.31, -22, 22) * P.s;
      sheet.position.set(P.x + (bake ? 0 : tug(state.dx)), P.y - (bake ? 0 : tug(state.dy)), 0);
      sheet.rotation.z = bake ? 0 : (13 * (1 - open) - clamp(state.dx * 0.31, -22, 22) * 0.2) * Math.PI / 180;
      if (inkLayer) {
        inkLayer.position.copy(sheet.position); inkLayer.rotation.copy(sheet.rotation);
        inkLayer.material.opacity = ease((p - 0.3) / 0.6);
      }
      shadow.visible = !bake;
      shadow.position.set(sheet.position.x + 0.02, sheet.position.y - 0.05 - 0.04 * (1 - open), -0.06);
      shadow.scale.set(P.w * (0.65 + 0.5 * open), P.h * (0.75 + 0.4 * open), 1);
    },
    dispose() { tex.dispose(); inkTex?.dispose(); },
  };
};

/* ───────── 접힌 쪽지: 경첩을 따라 휘어지며 넘어가는 덮개 ───────── */
const HINGE = {
  right: { along: [-1, 0], hinge: [0.5, 0] }, left: { along: [1, 0], hinge: [-0.5, 0] },
  down: { along: [0, 1], hinge: [0, -0.5] }, up: { along: [0, -1], hinge: [0, 0.5] },
};
/**
 * @param {{ el: Element, inner: HTMLCanvasElement, front: HTMLCanvasElement, back: HTMLCanvasElement, direction: string, state: { fold: number, dragging: boolean, openAt?: number } }} o
 */
export const foldedNote = ({ el, inner, front, back, direction, state }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 16);
  const dir = HINGE[direction] ?? HINGE.right;
  const texInner = textureOf(THREE, inner), texFront = textureOf(THREE, front), texBack = textureOf(THREE, back);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), lambert(THREE, texInner));
  const SEG = 36;
  const horizontal = dir.along[1] === 0;
  const flapGeo = horizontal ? new THREE.PlaneGeometry(1, 1, SEG, 1) : new THREE.PlaneGeometry(1, 1, 1, SEG);
  const flat = Float32Array.from(flapGeo.attributes.position.array);
  const flapFront = new THREE.Mesh(flapGeo, lambert(THREE, texFront, { side: THREE.FrontSide, transparent: true }));
  const flapBack = new THREE.Mesh(flapGeo, lambert(THREE, texBack, { side: THREE.BackSide, transparent: true }));
  // 덮개가 들릴 때 아래 종이에 지는 그늘
  const shadeTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 4;
    const g = c.getContext('2d'); const grad = g.createLinearGradient(0, 0, 64, 0);
    grad.addColorStop(0, cssVar('--color-paper-shadow') || cssVar('--color-gl-dark')); grad.addColorStop(1, 'transparent');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 4);
    return new THREE.CanvasTexture(c);
  })();
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false, opacity: 0 }));
  const shadow = softShadow(THREE);
  stage.scene.add(shadow, base, shade, flapFront, flapBack);
  let shown = 0;
  const N = 64;
  const prof = new Float32Array((N + 1) * 2);
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => Math.abs(state.fold - shown) < 1e-3 && !state.dragging && !(state.openAt && performance.now() - state.openAt < 900),
    update(t, dt, w, h, k, view) {
      const rect = el.getBoundingClientRect();
      const P = stage.place(view, rect);
      shown = state.dragging ? state.fold : shown + (state.fold - shown) * Math.min(1, dt * 7.5);
      const A = clamp(shown, 0, 1) * Math.PI * 0.995;
      // 경첩 쪽이 먼저 넘어가고 끝은 살짝 뒤따라와요 (종이가 휘어요)
      const bend = 0.85 * Math.sin(A);
      const L = horizontal ? P.w : P.h;
      let ax = 0, az = 0;
      prof[0] = 0; prof[1] = 0;
      for (let i = 1; i <= N; i++) {
        const u = (i - 0.5) / N;
        const a = A + bend * (u - 0.35) * -1;
        ax += Math.cos(a) * L / N; az += Math.sin(a) * L / N;
        prof[i * 2] = ax; prof[i * 2 + 1] = az;
      }
      const pos = flapGeo.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        const fx = flat[i], fy = flat[i + 1];
        // u: 경첩에서 떨어진 정도 (0~1), s: 경첩을 따라간 자리
        const u = horizontal ? (dir.along[0] < 0 ? 0.5 - fx : fx + 0.5) : (dir.along[1] > 0 ? fy + 0.5 : 0.5 - fy);
        const j = Math.min(N, Math.round(u * N));
        const along = prof[j * 2], z = prof[j * 2 + 1] + 0.002;
        if (horizontal) { pos[i] = dir.hinge[0] * P.w + dir.along[0] * along; pos[i + 1] = fy * P.h; }
        else { pos[i] = fx * P.w; pos[i + 1] = dir.hinge[1] * P.h + dir.along[1] * along; }
        pos[i + 2] = z;
      }
      flapGeo.attributes.position.needsUpdate = true;
      flapGeo.computeVertexNormals();
      for (const m of [flapFront, flapBack]) m.position.set(P.x, P.y, 0);
      base.position.set(P.x, P.y, 0); base.scale.set(P.w, P.h, 1);
      // 덮개 그늘: 덮개가 반쯤 들렸을 때 가장 짙어요
      const reach = Math.max(0, Math.cos(A)) * L;
      shade.material.opacity = 0.5 * Math.sin(A) * (1 - shown);
      if (horizontal) { shade.scale.set(Math.max(1e-3, L - reach), P.h, 1); shade.position.set(P.x + dir.hinge[0] * P.w + dir.along[0] * (reach + (L - reach) / 2), P.y, 0.001); shade.rotation.z = dir.along[0] < 0 ? Math.PI : 0; }
      else { shade.scale.set(Math.max(1e-3, L - reach), P.w, 1); shade.position.set(P.x, P.y + dir.hinge[1] * P.h + dir.along[1] * (reach + (L - reach) / 2), 0.001); shade.rotation.z = dir.along[1] > 0 ? Math.PI / 2 : -Math.PI / 2; }
      // 다 넘긴 덮개는 잠깐 뒤 사라져요 (원래 쪽지와 같아요)
      const gone = state.openAt ? clamp((performance.now() - state.openAt - 450) / 300, 0, 1) : 0;
      flapFront.material.opacity = flapBack.material.opacity = 1 - gone;
      shadow.position.set(P.x + 0.015, P.y - 0.04, -0.05); shadow.scale.set(P.w * 1.18, P.h * 1.3, 1);
    },
    dispose() { texInner.dispose(); texFront.dispose(); texBack.dispose(); shadeTex.dispose(); },
  };
};

/* ───────── 종이 뒤집기: 손끝을 따라 휘며 기울다가 한 번에 뒤집혀요 ───────── */
/**
 * 기울기는 원래 카드의 --tc-tilt를 그대로 읽어요. back은 뒤에서 보이니 좌우를 뒤집어 줘야 바로 읽혀요 (mirrored).
 * @param {{ el: HTMLElement, front: HTMLCanvasElement, back: HTMLCanvasElement, state: { flipAt?: number } }} o
 */
export const flipCard = ({ el, front, back, state }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 16);
  const texF = textureOf(THREE, front), texB = textureOf(THREE, back);
  const SEG = 32;
  const geo = new THREE.PlaneGeometry(1, 1, SEG, 1);
  const flat = Float32Array.from(geo.attributes.position.array);
  const faceF = new THREE.Mesh(geo, lambert(THREE, texF, { side: THREE.FrontSide }));
  const faceB = new THREE.Mesh(geo, lambert(THREE, texB, { side: THREE.BackSide }));
  const shadow = softShadow(THREE);
  const card = new THREE.Group();
  card.add(faceF, faceB);
  stage.scene.add(shadow, card);
  let tilt = 0, dir = 1;
  const want = () => parseFloat(el.style.getPropertyValue('--tc-tilt')) || 0;
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => Math.abs(want() - tilt) < 0.05 && !(state.flipAt && performance.now() - state.flipAt < 800),
    update(t, dt, w, h, k, view) {
      const rect = el.getBoundingClientRect();
      const P = stage.place(view, rect);
      const raw = want();
      if (raw) dir = Math.sign(raw);
      tilt += (raw - tilt) * Math.min(1, dt * 14);
      const flip = state.flipAt ? ease((performance.now() - state.flipAt) / 560) : 0;
      const angle = (tilt * Math.PI) / 180 * (1 - flip) + flip * Math.PI * dir;
      // 휘어짐: 기울수록, 뒤집히는 가운데일수록 종이가 둥글게 휘어요
      const curl = (Math.abs(Math.sin(angle)) * 0.12 + Math.abs(tilt) / 32 * 0.05) * Math.sign(Math.sin(angle) || 1);
      const pos = geo.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        const fx = flat[i];
        pos[i] = fx * P.w;
        pos[i + 1] = flat[i + 1] * P.h;
        pos[i + 2] = -curl * (fx * 2) * (fx * 2) * P.w * 0.5;
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
      card.position.set(P.x, P.y, Math.sin(flip * Math.PI) * 0.18);
      card.rotation.y = angle;
      shadow.position.set(P.x + 0.02, P.y - 0.045, -0.06);
      shadow.scale.set(P.w * (1.15 - 0.4 * Math.abs(Math.sin(angle))), P.h * 1.28, 1);
    },
    dispose() { texF.dispose(); texB.dispose(); },
  };
};

/* ───────── 조각 퍼즐: 찢어진 가장자리와 두께가 있는 종이 조각 ───────── */
/** 찢어진 선 하나: 0→1을 따라 0.5 둘레로 들쭉날쭉, 가운데(중간 점)는 딱 0.5 (두 선이 만나는 곳) */
function tearLine(steps = 28) {
  const out = [];
  let drift = 0;
  for (let i = 0; i <= steps; i++) {
    drift = drift * 0.55 + (Math.random() - 0.5) * 0.035;
    out.push(0.5 + drift + (Math.random() - 0.5) * 0.014);
  }
  out[steps / 2] = 0.5;
  return out;
}
/**
 * 네 조각 모양 (문서 좌표 0~1, y는 위가 1). 두 조각이 같은 찢어진 선을 나눠 가져서 맞추면 딱 맞아요.
 * q0 왼쪽 위, q1 오른쪽 위, q2 왼쪽 아래, q3 오른쪽 아래. 꼭짓점은 반시계 방향.
 * @param {number[]} [vx] 세로 찢긴 선의 x (위→아래)  @param {number[]} [hy] 가로 찢긴 선의 y (왼쪽→오른쪽)
 */
export function jigsawShapes(vx = tearLine(), hy = tearLine()) {
  const n = vx.length - 1, m = hy.length - 1;
  const V = vx.map((x, i) => [x, 1 - i / n]); // 위(y=1) → 아래(y=0)
  const H = hy.map((y, i) => [i / m, y]); // 왼쪽(x=0) → 오른쪽(x=1)
  const vTop = V.slice(0, n / 2 + 1), vBottom = V.slice(n / 2), hLeft = H.slice(0, m / 2 + 1), hRight = H.slice(m / 2);
  const rev = (a) => [...a].reverse();
  return [
    [[0, 1], ...hLeft, ...rev(vTop).slice(1)],
    [...vTop, ...hRight.slice(1), [1, 1]],
    [[0, 0], ...rev(vBottom), ...rev(hLeft).slice(1)],
    [[1, 0], ...rev(hRight), ...vBottom.slice(1)],
  ];
}
/**
 * @param {{ el: Element, doc: HTMLCanvasElement, state: { turns: number[], solvedAt?: number, gapPx: number, pressed?: number[] }, bake?: boolean, shapes?: number[][][] }} o
 */
export const jigsawPieces = ({ el, doc, state, bake = false, shapes = jigsawShapes() }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 24);
  const tex = textureOf(THREE, doc);
  // 조각 옆면 (두께): 그늘만 구울 때는 틈과 같은 어두운 색
  const edge = lambert(THREE, null, { color: colorOf(THREE, tools, bake ? '--color-gl-seam' : '--color-jigsaw-paper') });
  const face = lambert(THREE, tex);
  const CENTERS = [[0.25, 0.75], [0.75, 0.75], [0.25, 0.25], [0.75, 0.25]];
  // 그늘만 구울 때: 조각 틈으로 찢어진 선이 어둡게 보이도록 뒤에 판 하나
  const seam = bake ? new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: colorOf(THREE, tools, '--color-gl-seam') })) : null;
  if (seam) { seam.position.z = -0.1; stage.scene.add(seam); }
  const pieces = shapes.map((pts, i) => {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x - CENTERS[i][0], y - CENTERS[i][1])));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, steps: 1 });
    // 윗면 UV = 문서 좌표 (조각 가운데 기준으로 옮긴 만큼 되돌려요)
    const uv = geo.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) + CENTERS[i][0], uv.getY(j) + CENTERS[i][1]);
    geo.translate(0, 0, -0.012);
    const mesh = new THREE.Mesh(geo, [face, edge]);
    const shadow = softShadow(THREE);
    stage.scene.add(shadow, mesh);
    return { mesh, shadow, angle: -(state.turns[i] ?? 0) * Math.PI / 2, lift: 0 };
  });
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => pieces.every((p, i) => Math.abs(p.angle + (state.turns[i] * Math.PI) / 2) < 1e-3 && p.lift < 1e-3)
      && !(state.solvedAt && performance.now() - state.solvedAt < 900),
    update(t, dt, w, h, k, view) {
      const rect = bake ? { left: 0, top: 0, width: w, height: h } : el.getBoundingClientRect();
      const P = stage.place(bake ? rect : view, rect);
      const S = P.w;
      const solved = bake ? 1 : state.solvedAt ? ease((performance.now() - state.solvedAt) / 420) : 0;
      const gap = (state.gapPx * (1 - solved) + (bake ? 0.9 : 0.6) * solved) * P.s;
      if (seam) { seam.position.x = P.x; seam.position.y = P.y; seam.scale.set(P.w * 0.995, P.h * 0.995, 1); }
      pieces.forEach((p, i) => {
        const goal = -(state.turns[i] * Math.PI) / 2;
        p.angle = bake ? goal : p.angle + (goal - p.angle) * Math.min(1, dt * 11);
        const moving = Math.min(1, Math.abs(goal - p.angle) * 2.2);
        p.lift = bake ? 0 : p.lift + (moving - p.lift) * Math.min(1, dt * 16);
        const [cx, cy] = CENTERS[i];
        const ox = (cx - 0.5) * S + Math.sign(cx - 0.5) * gap / 2;
        const oy = (cy - 0.5) * S + Math.sign(cy - 0.5) * gap / 2;
        p.mesh.scale.set(S, S, S);
        p.mesh.position.set(P.x + ox, P.y + oy, p.lift * 0.05);
        p.mesh.rotation.set(p.lift * 0.08 * Math.sign(cy - 0.5), -p.lift * 0.06 * Math.sign(cx - 0.5), p.angle);
        p.shadow.visible = !bake;
        p.shadow.position.set(P.x + ox + 0.01 + p.lift * 0.02, P.y + oy - 0.02 - p.lift * 0.03, -0.03);
        p.shadow.scale.set(S * 0.62 * (1 + p.lift * 0.15), S * 0.66 * (1 + p.lift * 0.15), 1);
        p.shadow.material.opacity = 0.9 - p.lift * 0.3;
      });
    },
    dispose() { tex.dispose(); },
  };
};

/* ───────── 끝난 모습의 그늘을 DOM 위에 곱하기 ───────── */
/** make로 그린 흰 종이의 빛·그늘을 구워 target의 --p3-shade로 넣어요 */
export function bakeShade(target, make) {
  const rect = target.getBoundingClientRect();
  const image = bakeGl(make, rect.width, rect.height);
  if (!image) return false;
  target.style.setProperty('--p3-shade', `url(${image.toDataURL('image/png')})`);
  return true;
}
/** 중간 회색 종이 (그늘만 구울 때: hard-light로 겹치면 회색은 그대로, 어두운 곳만 그늘·밝은 곳은 빛이 돼요) */
export function plainPaper(width, height) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(width)); c.height = Math.max(1, Math.round(height));
  const g = c.getContext('2d');
  g.fillStyle = cssVar('--color-gl-neutral');
  g.fillRect(0, 0, c.width, c.height);
  return c;
}


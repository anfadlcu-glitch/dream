// three.js(WebGL)로 그리는 화면 연출의 공용 무대.
// - three.js는 연출이 필요한 작품에서만 뒤늦게 불러와요 (약 680KB).
// - 아직 못 불러왔거나 WebGL이 안 되는 기기에서는 glReady()가 false → 원래 CSS 연출을 그대로 써요.
// - 캔버스 하나를 화면 맨 위에 깔고, 연출 여러 개를 한 캔버스에 같이 그려요. 터치는 막지 않아요.
// 색은 css/tokens.css의 변수만 읽어요 (tokenColor).

const THREE_URL = '../../vendor/three/three-0.170.0.module.min.js';

/** @type {any} */
let THREE = null;
/** @type {Promise<any>|null} */
let loading = null;
let supported = null;

export function glSupported() {
  if (supported != null) return supported;
  try {
    const probe = document.createElement('canvas');
    // three.js 0.170은 WebGL2만 써요. WebGL1뿐인 오래된 기기는 CSS 연출로.
    supported = Boolean(probe.getContext('webgl2'));
  } catch { supported = false; }
  return supported;
}

/** 미리 불러오기. 실패해도 조용히 CSS 연출로 남아요. */
export function warmGl() {
  if (loading || !glSupported()) return loading;
  loading = import(THREE_URL).then((mod) => { THREE = mod; return mod; }, () => { supported = false; return null; });
  return loading;
}

export const glReady = () => Boolean(THREE) && supported !== false;

/* ---------- 색: 토큰 → [r,g,b,a] (0~1) ---------- */
let probe2d = null;
export function cssColor(value, fallback = [1, 1, 1, 1]) {
  if (!value) return fallback;
  try {
    probe2d ??= document.createElement('canvas').getContext('2d');
    probe2d.fillStyle = '#000';
    probe2d.fillStyle = String(value).trim();
    const out = String(probe2d.fillStyle);
    if (out.startsWith('#')) {
      const n = parseInt(out.slice(1), 16);
      return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, 1];
    }
    const m = out.match(/[\d.]+/g)?.map(Number) ?? [];
    return [m[0] / 255, m[1] / 255, m[2] / 255, m[3] ?? 1];
  } catch { return fallback; }
}
export function tokenColor(name, fallback) {
  const value = getComputedStyle(document.body ?? document.documentElement).getPropertyValue(name);
  return cssColor(value, fallback);
}

/* ---------- 무대 ---------- */
let renderer = null, canvas = null, frame = 0, last = 0;
const acts = new Set();

function ensureStage() {
  if (renderer) return renderer;
  canvas = document.createElement('canvas');
  canvas.className = 'gl-fx';
  canvas.setAttribute('aria-hidden', 'true');
  renderer = new THREE.WebGLRenderer({ failIfMajorPerformanceCaveat: false, canvas, alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 1.5));
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    for (const act of [...acts]) act.stop();
    renderer?.dispose(); renderer = null; canvas?.remove(); canvas = null; supported = false;
  });
  return renderer;
}

function tick(now) {
  frame = 0;
  if (!renderer || !acts.size) return;
  const w = innerWidth, h = innerHeight;
  const size = renderer.getSize(new THREE.Vector2());
  if (size.x !== w || size.y !== h) renderer.setSize(w, h, false);
  const dt = Math.min(0.05, (now - (last || now)) / 1000);
  last = now;
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, w, h);
  renderer.clear();
  for (const act of [...acts]) {
    const t = (now - act.start) / 1000;
    if (t * 1000 >= act.ms || (act.box && !act.box.isConnected)) { act.stop(); continue; }
    try {
      // box: 작가 편집기의 미리보기 칸처럼, 화면 일부에만 그려야 할 때 그 칸 안으로 잘라 그려요
      const view = act.box ? act.box.getBoundingClientRect() : { left: 0, top: 0, width: w, height: h };
      if (view.width < 1 || view.height < 1) continue;
      if (act.box) {
        renderer.setViewport(view.left, h - view.top - view.height, view.width, view.height);
        renderer.setScissor(view.left, h - view.top - view.height, view.width, view.height);
        renderer.setScissorTest(true);
      } else {
        renderer.setViewport(0, 0, w, h);
        renderer.setScissorTest(false);
      }
      act.fx.update(t, dt, view.width, view.height, t * 1000 / act.ms, view);
      renderer.clearDepth();
      renderer.render(act.fx.scene, act.fx.camera);
    } catch { act.stop(); }
  }
  if (acts.size) frame = requestAnimationFrame(tick);
}

/**
 * 연출 하나를 틀어요. make(THREE, tools)는 { scene, camera, update(t, dt, w, h, k), dispose? }를 돌려줘요.
 * k는 0→1 진행도. 돌려주는 값은 { remove() } — 예전 CSS 덮개처럼 지울 수 있어요.
 * box를 주면 그 요소(미리보기 칸)가 보이는 자리에만 그려요.
 * @param {Element|null} [box]
 * @returns {{ remove(): void } | null}
 */
export function playGl(make, ms, box = null) {
  if (!glReady()) return null;
  let fx;
  try {
    ensureStage();
    fx = make(THREE, { tokenColor, cssColor, textureFromCanvas });
  } catch { return null; }
  if (!canvas.isConnected) document.body.append(canvas);
  const act = {
    fx, ms, box, start: performance.now(),
    stop() {
      if (!acts.delete(act)) return;
      try { disposeScene(fx); } catch { /* 이미 정리됨 */ }
      if (!acts.size) { renderer?.clear(); canvas?.remove(); last = 0; }
    },
  };
  acts.add(act);
  if (!frame) frame = requestAnimationFrame(tick);
  return { remove: () => act.stop() };
}

function textureFromCanvas(source) {
  // 색 공간 변환 없이 그대로 (셰이더도 sRGB 값을 그대로 내보내요)
  return new THREE.CanvasTexture(source);
}

function disposeScene(fx) {
  fx.dispose?.();
  fx.scene.traverse((obj) => {
    obj.geometry?.dispose();
    const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
    for (const mat of mats) {
      for (const u of Object.values(mat.uniforms ?? {})) u?.value?.isTexture && u.value.dispose();
      mat.map?.dispose(); mat.dispose();
    }
  });
}

/** 작품 안에 three.js 연출이 하나라도 있으면 미리 불러와요. */
export function storyWantsGl(story, isGlBlock) {
  let found = false;
  const walk = (node) => {
    if (found || !node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (isGlBlock(node)) { found = true; return; }
    for (const value of Object.values(node)) if (value && typeof value === 'object') walk(value);
  };
  walk(story?.scenes);
  return found;
}

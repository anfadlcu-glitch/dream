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
let renderer = null, canvas = null, frame = 0, last = 0, stillKey = '';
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
  // 종이 소품처럼 오래 떠 있는 연출: 모두 멈춰 있고 자리도 그대로면 다시 그리지 않아요 (배터리)
  const key = `${w}x${h}|` + [...acts].map((act) => {
    const r = act.box?.getBoundingClientRect();
    return r ? `${r.left.toFixed(1)},${r.top.toFixed(1)},${r.width.toFixed(1)},${r.height.toFixed(1)}` : '-';
  }).join('|');
  if (key === stillKey && [...acts].every((act) => act.fx.still?.() && act.box?.isConnected)) {
    frame = requestAnimationFrame(tick);
    return;
  }
  stillKey = [...acts].every((act) => act.fx.still) ? key : '';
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
        // clipRect: 그림은 view 크기로 그리되, 보이는 곳은 이 칸(미리보기 칸 등) 안으로만
        const clip = act.box.clipRect?.();
        const x0 = Math.max(view.left, clip?.left ?? 0, 0), y0 = Math.max(view.top, clip?.top ?? 0, 0);
        const x1 = Math.min(view.left + view.width, clip ? clip.left + clip.width : w, w);
        const y1 = Math.min(view.top + view.height, clip ? clip.top + clip.height : h, h);
        if (x1 - x0 < 1 || y1 - y0 < 1) continue;
        renderer.setViewport(view.left, h - view.top - view.height, view.width, view.height);
        renderer.setScissor(x0, h - y1, x1 - x0, y1 - y0);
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
 * 연출 하나를 틀어요. make(THREE, tools)는 { scene, camera, update(t, dt, w, h, k), dispose?, still? }를 돌려줘요.
 * still()이 true면 '지금 멈춰 있음' → 모든 연출이 멈춰 있고 자리도 그대로면 그 프레임은 건너뛰어요.
 * k는 0→1 진행도. 돌려주는 값은 { remove() } — 예전 CSS 덮개처럼 지울 수 있어요.
 * box를 주면 그 요소(미리보기 칸)가 보이는 자리에만 그려요.
 * box는 getBoundingClientRect()와 isConnected만 있으면 돼요. clipRect()가 있으면 그 안으로만 잘라 보여요.
 * strength(0.2~1)를 주면 연출 전체가 그만큼 옅어져요.
 * @param {{ getBoundingClientRect(): { left: number, top: number, width: number, height: number }, isConnected: boolean, clipRect?: () => ({ left: number, top: number, width: number, height: number } | null) }|null} [box]
 * @returns {{ remove(): void } | null}
 */
export function playGl(make, ms, box = null, strength = 1) {
  if (!glReady()) return null;
  let fx;
  try {
    ensureStage();
    fx = make(THREE, { tokenColor, cssColor, textureFromCanvas });
    if (strength < 1) fadeScene(fx.scene, strength);
  } catch { return null; }
  if (!canvas.isConnected) document.body.append(canvas);
  const act = {
    fx, ms, box, start: performance.now(),
    stop() {
      if (!acts.delete(act)) return;
      try { disposeScene(fx); } catch { /* 이미 정리됨 */ }
      stillKey = '';
      if (!acts.size) { renderer?.clear(); canvas?.remove(); last = 0; }
    },
  };
  acts.add(act);
  if (!frame) frame = requestAnimationFrame(tick);
  return { remove: () => act.stop() };
}

/** 연출 전체를 옅게 (작가가 정한 진하기 0.2~1): 셰이더가 마지막에 내보내는 값에 한 번 더 곱해요 */
function fadeScene(scene, strength) {
  const done = new Set();
  scene.traverse((obj) => {
    for (const mat of [].concat(obj.material ?? [])) {
      if (done.has(mat)) continue;
      done.add(mat);
      mat.transparent = true;
      if (mat.isShaderMaterial && /void\s+main\s*\(/.test(mat.fragmentShader)) {
        mat.uniforms.uFxFade = { value: strength };
        mat.fragmentShader = `${mat.fragmentShader.replace(/void\s+main\s*\(/, 'void fxMain(')}
uniform float uFxFade;
void main(){ fxMain(); gl_FragColor *= uFxFade; }`;
      } else mat.opacity *= strength;
    }
  });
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

/**
 * 장면 한 장을 그림으로 구워요 (화면에는 안 나와요). 다 펼친 종이의 주름 그늘처럼, 움직임이 끝난 모습을 남길 때 써요.
 * @returns {HTMLCanvasElement|null}
 */
export function bakeGl(make, width, height, k = 1) {
  if (!glReady()) return null;
  const w = Math.max(1, Math.round(width)), h = Math.max(1, Math.round(height));
  const scale = Math.min(globalThis.devicePixelRatio || 1, 2);
  const W = Math.round(w * scale), H = Math.round(h * scale);
  let fx = null, target = null;
  try {
    ensureStage();
    fx = make(THREE, { tokenColor, cssColor, textureFromCanvas });
    fx.update(1, 0, w, h, k, { left: 0, top: 0, width: w, height: h });
    target = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.setScissorTest(false);
    // 렌더 타깃을 고르면 그 크기 그대로 그려요 (setViewport는 화면 배율을 곱해서 쓰면 안 돼요)
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(fx.scene, fx.camera);
    const pixels = new Uint8Array(W * H * 4);
    renderer.readRenderTargetPixels(target, 0, 0, W, H, pixels);
    renderer.setRenderTarget(before);
    const out = document.createElement('canvas');
    out.width = W; out.height = H;
    const g = out.getContext('2d');
    const image = g.createImageData(W, H);
    // 렌더 타깃은 선형 색으로 그려져요 → 화면과 같은 sRGB로 바꾸고, 위아래를 뒤집어요
    const lut = new Uint8Array(256);
    for (let i = 0; i < 256; i++) { const c = i / 255; lut[i] = Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)); }
    for (let y = 0; y < H; y++) {
      const from = (H - 1 - y) * W * 4, to = y * W * 4;
      for (let i = 0; i < W * 4; i += 4) {
        // 가장자리(반투명)는 색이 알파만큼 곱해져 있어요 → 나눠서 되돌려야 테두리가 거뭇하지 않아요
        const a = pixels[from + i + 3], un = a > 0 && a < 255 ? 255 / a : 1;
        image.data[to + i] = lut[Math.min(255, Math.round(pixels[from + i] * un))];
        image.data[to + i + 1] = lut[Math.min(255, Math.round(pixels[from + i + 1] * un))];
        image.data[to + i + 2] = lut[Math.min(255, Math.round(pixels[from + i + 2] * un))];
        image.data[to + i + 3] = a;
      }
    }
    g.putImageData(image, 0, 0);
    return out;
  } catch {
    return null;
  } finally {
    try { if (fx) disposeScene(fx); } catch { /* 이미 정리됨 */ }
    target?.dispose();
    if (!acts.size) canvas?.remove();
  }
}

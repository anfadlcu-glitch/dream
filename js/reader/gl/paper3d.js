// 종이 소품을 진짜 종이처럼: 두께·빛·그림자·주름이 있는 three.js 종이를 원래 소품 위에 겹쳐 그려요.
// - 글자·단추·손동작·저장은 원래 DOM 그대로예요 (화면 읽기 프로그램도 그대로). DOM은 안 보이게만 두고 자리를 잡아요.
// - DOM 글자는 글자마다 실제 위치(Range)를 읽어 종이 그림에 똑같이 옮겨 그려요.
// - 움직임이 끝나면 3D를 내리고 DOM을 다시 보여 줘요. 주름처럼 남아야 할 그늘은 그림으로 구워 DOM 위에 곱해요.
// 색은 모두 tokens.css 변수(계산된 스타일)에서 읽어요.
import { glReady, playGl, bakeGl } from './runtime.js?v=gl12';

const reduceMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
/** 3D 종이를 써도 되는지: three.js 준비됨 + 움직임 줄이기 아님 + 바로 보여 주기 아님 */
export const paper3dOk = (ctx) => Boolean(glReady() && !ctx.instant && !ctx.reduceMotion && !ctx.readAll && !ctx.skipping?.() && !reduceMotion());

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
export const afterFonts = (fn, root = null) => {
  let started = false;
  const go = () => { if (!started) { started = true; requestAnimationFrame(() => fn()); } };
  const fonts = globalThis.document?.fonts;
  // root 안 글자가 쓰는 글꼴을 직접 불러요 (아직 화면에 안 그려진 글꼴은 fonts.ready가 기다려 주지 않아요)
  const loads = [];
  if (fonts?.load && root) {
    const seen = new Set();
    for (const node of [root, ...root.querySelectorAll('*')]) {
      if (!node.firstChild || ![...node.childNodes].some((c) => c.nodeType === 3 && c.data.trim())) continue;
      const cs = getComputedStyle(node);
      const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      if (seen.has(font)) continue;
      seen.add(font);
      loads.push(fonts.load(font, node.textContent.slice(0, 40)).catch(() => {}));
    }
  }
  Promise.all([...loads, fonts?.ready]).then(go, go);
  setTimeout(go, 1500); // 글꼴이 늦어도 1.5초 뒤엔 시작
};
/** 3D로 그릴 소품은 처음부터 DOM 그림을 숨겨요 (원래 모습이 잠깐 보였다 사라지지 않게). 3D를 못 틀면 release3d */
export const hold3d = (box) => { box.classList.add('p3'); return true; };
export const release3d = (box) => { box.classList.remove('p3', 'p3-done'); };

/* ───────── DOM → 종이 그림 ───────── */
/**
 * root 안의 글자를 실제 자리 그대로 캔버스에 옮겨 그려요.
 * @param {Element} root
 * @param {{ paper?: string, decorate?: (g: CanvasRenderingContext2D, w: number, h: number) => void, grain?: boolean, ink?: boolean, scale?: number }} [opts]
 */
export function paintDom(root, opts = {}) {
  // flat: 소품 자체의 기울기(rotate)는 3D가 맡으니, 그리는 동안만 반듯하게 펴요
  if (opts.flat) root.classList.add('p3-flat');
  try { return paintFlat(root, opts); } finally { if (opts.flat) root.classList.remove('p3-flat'); }
}
const visibleColor = (c) => Boolean(c) && c !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(c);
/** el부터 root 바로 안쪽까지의 투명도(opacity)를 곱해요 (root 자신은 3D로 그리는 동안 투명할 수 있어서 빼요) */
function opacityOf(el, root) {
  let a = 1;
  for (let n = el; n && n !== root; n = n.parentElement) {
    const o = parseFloat(getComputedStyle(n).opacity);
    a *= Number.isNaN(o) ? 1 : o;
  }
  return a;
}
function roundedPath(g, x, y, w, h, cs) {
  const r = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius]
    .map((v) => Math.min(parseFloat(v) || 0, w / 2, h / 2));
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
}
/** root 안에서 node까지 쌓인 기울기(라디안). root 자신의 기울기는 3D가 맡아요 */
function angleIn(node, root, cache) {
  if (!node || node === root) return 0;
  if (cache.has(node)) return cache.get(node);
  const own = getComputedStyle(node).transform;
  const a = angleIn(node.parentElement, root, cache) + (own && own !== 'none' ? tiltOf(node) * Math.PI / 180 : 0);
  cache.set(node, a);
  return a;
}
/** 상자 하나: 배경색·테두리·사진 (그라데이션 무늬는 decorate로 따로). (x, y)는 왼쪽 위, 기울어진 상자는 가운데를 축으로 돌려 그려요 */
function paintBox(g, node, cs, x, y, w, h, fill, angle = 0) {
  if (angle) {
    g.save();
    g.translate(x + w / 2, y + h / 2); g.rotate(angle);
    const ow = node.offsetWidth || w, oh = node.offsetHeight || h;
    paintBox(g, node, cs, -ow / 2, -oh / 2, ow, oh, fill, 0);
    g.restore();
    return;
  }
  if (fill && visibleColor(cs.backgroundColor)) { g.fillStyle = cs.backgroundColor; roundedPath(g, x, y, w, h, cs); g.fill(); }
  const sides = [['Top', x, y, w, 0], ['Right', x + w, y, 0, h], ['Bottom', x, y + h, w, 0], ['Left', x, y, 0, h]];
  for (const [side, sx, sy, sw, sh] of sides) {
    const bw = parseFloat(cs[`border${side}Width`]) || 0;
    const color = cs[`border${side}Color`];
    if (!bw || cs[`border${side}Style`] === 'none' || !visibleColor(color)) continue;
    g.fillStyle = color;
    g.fillRect(side === 'Right' ? sx - bw : sx, side === 'Bottom' ? sy - bw : sy, sw || bw, sh || bw);
  }
  if (node.tagName === 'IMG' && node.complete && node.naturalWidth) {
    // object-fit: cover 처럼 가운데를 잘라 채워요
    const k = Math.max(w / node.naturalWidth, h / node.naturalHeight);
    const sw = w / k, sh = h / k;
    try { g.drawImage(node, (node.naturalWidth - sw) / 2, (node.naturalHeight - sh) / 2, sw, sh, x, y, w, h); } catch { /* 못 그리는 사진은 빈 자리 */ }
  }
}
function paintFlat(root, opts) {
  const rect = root.getBoundingClientRect();
  const scale = opts.scale ?? Math.min(2, Math.max(1.5, globalThis.devicePixelRatio || 1));
  const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
  // view: 긴 본문은 화면에 보이는 칸(화면 좌표)만 그려요. 그 밖의 상자·글자는 건너뛰어요
  const view = opts.view ?? null;
  const out = (r) => Boolean(view) && (r.right < view.left || r.left > view.left + view.width || r.bottom < view.top || r.top > view.top + view.height);
  const c = document.createElement('canvas');
  c.width = Math.ceil((view ? view.width : w) * scale); c.height = Math.ceil((view ? view.height : h) * scale);
  const g = c.getContext('2d');
  g.scale(scale, scale);
  if (view) g.translate(rect.left - view.left, rect.top - view.top);
  const rootStyle = getComputedStyle(root);
  const bg = rootStyle.backgroundColor;
  const blank = opts.paper === 'transparent';
  if (!blank) {
    // 둥근 모서리 밖은 투명 (3D 종이도 그 모양대로 잘려요)
    g.fillStyle = opts.paper ?? (visibleColor(bg) ? bg : cssVar('--color-paper'));
    roundedPath(g, 0, 0, w, h, rootStyle); g.fill();
    g.save(); roundedPath(g, 0, 0, w, h, rootStyle); g.clip();
    if (opts.grain !== false) grain(g, w, h);
    g.restore();
  }
  const angles = new Map();
  if (!blank && opts.boxes !== false) {
    for (const node of [root, ...root.querySelectorAll('*')]) {
      if (node.closest('[hidden], [data-p3-skip]') || node instanceof SVGElement) continue;
      const cs = getComputedStyle(node);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = node.getBoundingClientRect();
      if (!r.width || !r.height || out(r)) continue;
      g.globalAlpha = opacityOf(node, root);
      paintBox(g, node, cs, r.left - rect.left, r.top - rect.top, r.width, r.height, node !== root, angleIn(node, root, angles));
    }
    g.globalAlpha = 1;
  }
  opts.decorate?.(g, w, h, rect);
  if (opts.ink === false) return c;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || parent.closest('[hidden], [data-p3-skip]')) continue;
    if (view) { range.selectNodeContents(node); if (out(range.getBoundingClientRect())) continue; }
    const cs = getComputedStyle(parent);
    if (cs.visibility === 'hidden') continue;
    g.globalAlpha = opacityOf(parent, root);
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
      if (!r.width || !r.height || out(r)) continue;
      const m = g.measureText(ch);
      const asc = m.fontBoundingBoxAscent ?? parseFloat(cs.fontSize) * 0.88;
      const desc = m.fontBoundingBoxDescent ?? parseFloat(cs.fontSize) * 0.24;
      // 글자 상자 가운데를 축으로, 기울어진 글(사진 메모·낙서)은 그만큼 돌려 써요
      const angle = angleIn(parent, root, angles);
      g.save();
      g.translate(r.left - rect.left + r.width / 2, r.top - rect.top + r.height / 2);
      if (angle) g.rotate(angle);
      g.fillText(ch, -m.width / 2, (asc - desc) / 2);
      g.restore();
    }
  }
  g.globalAlpha = 1;
  if (opts.pseudo) paintPseudo(g, root, rect, out);
  return c;
}
/** 글자로 된 ::before/::after (장면 제목 양옆 줄표 등)를 글 앞뒤에 이어 써요 */
function paintPseudo(g, root, rect, out) {
  const range = document.createRange();
  for (const node of root.querySelectorAll('*')) {
    if (node.closest('[hidden], [data-p3-skip]') || node instanceof SVGElement) continue;
    const r = node.getBoundingClientRect();
    if (!r.width || !r.height || out(r)) continue;
    for (const where of ['::before', '::after']) {
      const cs = getComputedStyle(node, where);
      const m = /^"(.*)"$/.exec(cs.content ?? '');
      if (!m || !m[1].trim() || cs.display !== 'inline' || cs.visibility === 'hidden') continue;
      range.selectNodeContents(node);
      const boxes = [...range.getClientRects()].filter((b) => b.width);
      const edge = where === '::before' ? boxes[0] : boxes[boxes.length - 1];
      if (!edge) continue;
      g.globalAlpha = opacityOf(node, root);
      g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      g.fillStyle = cs.color;
      g.textBaseline = 'middle';
      g.textAlign = where === '::before' ? 'right' : 'left';
      // 글자 상자(edge)에는 ::before/::after가 안 들어가요: 앞은 글 왼쪽에 붙여, 뒤는 글 오른쪽에 붙여 써요
      g.fillText(m[1], (where === '::before' ? edge.left : edge.right) - rect.left, edge.top + edge.height / 2 - rect.top);
    }
  }
  g.globalAlpha = 1; g.textAlign = 'start'; g.textBaseline = 'alphabetic';
}
/**
 * 줄 공책 무늬 (CSS repeating-linear-gradient와 같은 자리): child 안에서 top부터 period마다 1px 줄
 * @param {CanvasRenderingContext2D} g @param {DOMRect} rootRect @param {Element} child
 */
export function ruleLines(g, rootRect, child, { period, offset = 0, color, margin = null, marginColor = color }) {
  const r = child.getBoundingClientRect();
  const x = r.left - rootRect.left, y = r.top - rootRect.top;
  g.fillStyle = color;
  for (let ly = y + offset + period - 1; ly < y + r.height; ly += period) g.fillRect(x, ly, r.width, 1);
  if (margin != null) { g.fillStyle = marginColor; g.fillRect(x + margin, y, 1, r.height); }
}
/** 기울어진 소품도: 기울기 전 크기(offsetWidth/Height)와 화면 위 가운데 */
export function layoutRect(el) {
  const r = el.getBoundingClientRect();
  const width = el.offsetWidth || r.width, height = el.offsetHeight || r.height;
  return { left: r.left + r.width / 2 - width / 2, top: r.top + r.height / 2 - height / 2, width, height };
}
/** 소품의 CSS 기울기(도) */
export function tiltOf(el) {
  try {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return Math.atan2(m.b, m.a) * 180 / Math.PI;
  } catch { return 0; }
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
 * @param {Element|null} [boundEl]
 */
export function frameOf(el, pad, clipEl = null, boundEl = null) {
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
      let left = area.left, top = Math.max(area.top, barBottom), right = area.left + area.width, bottom = area.top + area.height;
      // boundEl: 그 상자 밖으로는 그리지 않아요 (카드 안에서만 넘어가는 장)
      const b = boundEl?.getBoundingClientRect();
      if (b) { left = Math.max(left, b.left); top = Math.max(top, b.top); right = Math.min(right, b.right); bottom = Math.min(bottom, b.bottom); }
      return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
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
const lambert = (THREE, map, extra = {}) => new THREE.MeshLambertMaterial({ map, side: THREE.FrontSide, alphaTest: extra.transparent ? 0 : 0.5, ...extra });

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
    still: () => !state.turn && Math.abs(state.fold - shown) < 1e-3 && !state.dragging && !(state.openAt && performance.now() - state.openAt < 900),
    update(t, dt, w, h, k, view) {
      const rect = el.getBoundingClientRect();
      const P = stage.place(view, rect);
      // 장 넘기기(state.turn): 시간에 따라 한 장이 넘어가요. reverse면 지난 장이 거꾸로 넘어와 덮여요
      let fade = null;
      if (state.turn) {
        const q = ease((performance.now() - state.turn.at) / state.turn.ms);
        state.fold = state.turn.reverse ? 1 - q : q;
        fade = state.turn.reverse ? clamp(q / 0.3, 0, 1) : 1 - clamp((q - 0.72) / 0.28, 0, 1);
        shown = state.fold;
        shadow.visible = false;
      }
      shown = state.dragging || state.turn ? state.fold : shown + (state.fold - shown) * Math.min(1, dt * 7.5);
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
      flapFront.material.opacity = flapBack.material.opacity = fade ?? 1 - gone;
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

/* ───────── 장 넘기기: 종이가 모서리부터 원통처럼 말려 올라가며 넘어가요 (사진첩·일지·매니저 노트) ───────── */
const ease3 = (x) => { const e = clamp(x, 0, 1); return e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2; };
/** 경첩 기준 좌표(a: 경첩 → 넘기는 끝, b: 경첩을 따라)를 종이 좌표(x, y)로 */
const AXIS = {
  left: { long: 'w', xy: (a, b) => [a, b], ab: (x, y) => [x, y] },
  up: { long: 'h', xy: (a, b) => [b, -a], ab: (x, y) => [-y, x] },
};
/**
 * q(0 펼침 → 1 다 넘김)일 때 말리는 모양: 말리는 선(법선 nx, ny와 거리 c)과 원통 반지름 R.
 * 처음엔 아래 모서리부터 비스듬히 들리고, 넘어갈수록 선이 경첩과 나란해져요. rigid(딱딱한 표지)는 휘지 않고 경첩에서 돌기만 해요.
 * @param {number} q @param {number} L 경첩에서 끝까지 길이 @param {number} B 경첩 길이
 */
export function curlAt(q, L, B, { rigid = false, stiff = false } = {}) {
  if (rigid) return { rigid: true, A: Math.PI * q, nx: 1, ny: 0, c: 0, R: 0 };
  const theta = (stiff ? 0.2 : 0.45) * Math.pow(1 - q, 1.3);
  const nx = Math.cos(theta), ny = -Math.sin(theta);
  const cmax = (L / 2) * nx - (B / 2) * ny;
  const R = L * (stiff ? 0.22 : 0.13) * (0.3 + 0.7 * Math.sin(Math.PI * q)) * (1 - q * q * q);
  return { rigid: false, A: 0, nx, ny, c: cmax + (-L / 2 - cmax) * q, R };
}
/** 기준 좌표의 점 (a, b)가 말린 뒤 가는 자리 [a, b, 높이] */
export function curlPoint(a, b, k, L) {
  if (k.rigid) { const r = a + L / 2; return [-L / 2 + r * Math.cos(k.A), b, r * Math.sin(k.A)]; }
  const d = a * k.nx + b * k.ny - k.c;
  if (d <= 0) return [a, b, 0];
  let dd, z;
  if (k.R > 1e-6 && d < Math.PI * k.R) { const f = d / k.R; dd = k.R * Math.sin(f); z = k.R * (1 - Math.cos(f)); }
  else { dd = -(d - Math.PI * k.R); z = 2 * k.R; }
  return [a + k.nx * (dd - d), b + k.ny * (dd - d), z];
}
/** 아래 장: 넘어가는 종이가 드리우는 그늘을 직접 그려요 (평평한 종이 = 원래 색 그대로) */
function underMaterial(THREE, map) {
  return new THREE.ShaderMaterial({
    uniforms: {
      map: { value: map }, uSize: { value: new THREE.Vector2(1, 1) }, uN: { value: new THREE.Vector2(1, 0) },
      uC: { value: 0 }, uR: { value: 0 }, uK: { value: 0 }, uL: { value: 1 },
    },
    vertexShader: `varying vec2 vUv; varying vec2 vP; uniform vec2 uSize;
      void main() { vUv = uv; vP = position.xy * uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform vec2 uN; uniform float uC, uR, uK, uL; varying vec2 vUv; varying vec2 vP;
      void main() {
        vec4 t = texture2D(map, vUv);
        if (t.a < 0.5) discard;
        float d = dot(vP, uN) - uC;
        float s = d > 0.0 ? uK * exp(-max(d - uR * 0.6, 0.0) / (0.2 * uL)) : 0.0;
        gl_FragColor = vec4(t.rgb * (1.0 - s), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
/** 종이 재질: 휜 곳에 빛이 살짝 번들거려요 */
const paperShine = (THREE, map, side, extra = {}) => new THREE.MeshPhongMaterial({
  map, side, transparent: true, alphaTest: 0.5, shininess: 26, specular: new THREE.Color(0.07, 0.07, 0.07), ...extra,
});
/** 그림 가운데 한 점의 색 (딱딱한 표지 옆면 색) */
function centerColor(THREE, canvas) {
  try {
    const [r, g, b] = canvas.getContext('2d').getImageData(canvas.width >> 1, canvas.height >> 1, 1, 1).data;
    return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace).multiplyScalar(0.62);
  } catch { return new THREE.Color(0.3, 0.3, 0.3); }
}
/**
 * @param {{ el: Element, front: HTMLCanvasElement, back: HTMLCanvasElement, under: HTMLCanvasElement, direction?: 'left'|'up', state: { at: number, ms: number, reverse: boolean }, rigid?: boolean, stiff?: boolean }} o
 */
export const curlLeaf = ({ el, front, back, under, direction = 'left', state, rigid = false, stiff = false }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 18, 0.45);
  const axis = AXIS[direction] ?? AXIS.left;
  const texF = textureOf(THREE, front), texB = textureOf(THREE, back), texU = textureOf(THREE, under);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), underMaterial(THREE, texU));
  const U = base.material.uniforms;
  stage.scene.add(base);
  const SEG = 44;
  const geo = new THREE.PlaneGeometry(1, 1, SEG, SEG);
  const flat = Float32Array.from(geo.attributes.position.array);
  const mats = [];
  let pivot = null, board = null;
  if (rigid) {
    // 딱딱한 표지: 두께 있는 판이 경첩에서 돌아요 (옆면은 표지 색보다 어둡게)
    const edge = new THREE.MeshLambertMaterial({ color: centerColor(THREE, front), transparent: true });
    const faceF = paperShine(THREE, texF, THREE.FrontSide), faceB = paperShine(THREE, texB, THREE.FrontSide);
    board = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [edge, edge, edge, edge, faceF, faceB]);
    pivot = new THREE.Group();
    pivot.add(board);
    stage.scene.add(pivot);
    mats.push(edge, faceF, faceB);
  } else {
    const leafF = new THREE.Mesh(geo, paperShine(THREE, texF, THREE.FrontSide));
    const leafB = new THREE.Mesh(geo, paperShine(THREE, texB, THREE.BackSide));
    stage.scene.add(leafF, leafB);
    mats.push(leafF.material, leafB.material);
  }
  return {
    scene: stage.scene, camera: stage.camera,
    update(t, dt, w, h, k, view) {
      const P = stage.place(view, el.getBoundingClientRect());
      const raw = clamp((performance.now() - state.at) / state.ms, 0, 1);
      const q = state.reverse ? 1 - ease3(raw) : ease3(raw);
      // 다 넘어간 장은 내려놓이며 사라지고, 거꾸로 넘어올 때는 처음에 나타나요 (DOM에는 한 장만 보여서)
      const fade = state.reverse ? clamp(raw / 0.16, 0, 1) : 1 - clamp((raw - 0.84) / 0.16, 0, 1);
      for (const m of mats) m.opacity = fade;
      const L = axis.long === 'w' ? P.w : P.h, B = axis.long === 'w' ? P.h : P.w;
      const K = curlAt(q, L, B, { rigid, stiff });
      base.position.set(P.x, P.y, 0); base.scale.set(P.w, P.h, 1);
      U.uSize.value.set(P.w, P.h); U.uL.value = L;
      const [nx, ny] = axis.xy(K.nx, K.ny);
      U.uN.value.set(nx, ny);
      if (rigid) {
        const T = 4 * P.s;
        pivot.position.set(P.x - P.w / 2, P.y, 0);
        pivot.rotation.set(0, -K.A, 0);
        board.position.set(P.w / 2, 0, T / 2); board.scale.set(P.w, P.h, T);
        U.uC.value = -L / 2 + L * Math.max(0, Math.cos(K.A)); U.uR.value = 0; U.uK.value = 0.42 * Math.sin(K.A) * fade;
        return;
      }
      const pos = geo.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        const [a, b] = axis.ab(flat[i] * P.w, flat[i + 1] * P.h);
        const [a2, b2, z] = curlPoint(a, b, K, L);
        const [x2, y2] = axis.xy(a2, b2);
        pos[i] = P.x + x2; pos[i + 1] = P.y + y2; pos[i + 2] = z + 0.0015;
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      U.uC.value = K.c; U.uR.value = K.R; U.uK.value = 0.4 * Math.sin(Math.PI * q) * fade;
    },
    dispose() { texF.dispose(); texB.dispose(); texU.dispose(); },
  };
};

/**
 * DOM은 이미 새 장으로 바뀐 뒤에 불러요. 잠깐 동안 3D로 지난 장이 말려 넘어가고, 끝나면 그냥 DOM이 보여요.
 * reverse면 지난 장(after)이 거꾸로 넘어와 덮여요 (이전 장 보기).
 * back: 종이 뒷면 그림 (없으면 backColor로 칠한 종이). 앞면 잉크가 옅게 비쳐요. rigid: 딱딱한 표지, stiff: 두꺼운 사진첩 장
 * @param {{ el: Element, before: HTMLCanvasElement, after: HTMLCanvasElement, direction?: 'left'|'up', reverse?: boolean, ms?: number, clip?: Element|null, backColor?: string, back?: HTMLCanvasElement|null, rigid?: boolean, stiff?: boolean, bound?: Element|null, delay?: number }} o
 */
export function turnLeaf({ el, before, after, direction = 'left', reverse = false, ms = 680, clip = null, backColor = '', back = null, rigid = false, stiff = false, bound = null, delay = 0 }) {
  const front = reverse ? after : before, under = reverse ? before : after;
  let sheet = back;
  if (!sheet) {
    sheet = document.createElement('canvas');
    sheet.width = front.width; sheet.height = front.height;
    const g = sheet.getContext('2d');
    g.fillStyle = backColor || cssVar('--color-paper-back');
    g.fillRect(0, 0, sheet.width, sheet.height);
  }
  if (!rigid) sheet = showThrough(sheet, front, 0.08);
  const r = el.getBoundingClientRect();
  const lift = 0.22 * Math.max(r.width, r.height);
  const pad = direction === 'up'
    ? { l: 40 + lift, r: 40 + lift, t: r.height + 50, b: 50 }
    : { l: r.width + 50, r: 40, t: 40 + lift, b: 40 + lift };
  // delay: 그동안은 넘기기 전 모습 그대로 (서류철이 닫힌 채 잠깐 보였다가 열려요)
  const state = { at: performance.now() + delay, ms, reverse };
  return playGl(curlLeaf({ el, front, back: sheet, under, direction, state, rigid, stiff }), ms + delay + 60, frameOf(el, pad, clip, bound));
}

/* ───────── 내려앉는 종이: 포스트잇은 손으로 꾹 눌러 붙이고 압정을 꽂아요. 기록지는 공기를 타고 내려앉아요 ───────── */
/** 빛이 왼쪽 위에서 와서, 높이 1만큼 뜬 곳의 그림자는 오른쪽 아래로 이만큼 밀려요 */
const SHADOW_DIR = [0.42, -0.58];
/** 흐린 네모 그림자 그림: 가운데 절반(0.25~0.75)이 종이 자리 */
function rectShadowTexture(THREE, token) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const shade = cssVar(token) || cssVar('--color-paper-shadow') || cssVar('--color-gl-dark');
  g.shadowColor = shade; g.shadowBlur = 16; g.shadowOffsetX = 1000;
  g.fillStyle = shade; g.fillRect(32 - 1000, 32, 64, 64);
  return new THREE.CanvasTexture(c);
}
const shadowMaterial = (THREE, map) => new THREE.MeshBasicMaterial({
  map, depthWrite: false, depthTest: false, transparent: false,
  blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
});
const STUCK = 0.17; // 포스트잇 위쪽 접착 띠 (전체 높이 중)
/** 시간 τ(초)에 종이 한 장의 자세 */
export function sheetPose(kind, tau, sign, curl = 0.36) {
  if (kind === 'postit') {
    const TOUCH = 0.36, PIN = TOUCH + 0.3;
    const e = 1 - Math.pow(1 - clamp(tau / TOUCH, 0, 1), 2);
    const t2 = Math.max(0, tau - TOUCH);
    // 위쪽이 먼저 닿아 붙고, 들려 있던 아래쪽이 탁 내려와 한두 번 튀어요
    const alpha = tau < TOUCH ? 0.75 - 0.15 * e : 0.015 + 0.585 * Math.exp(-6.5 * t2) * Math.abs(Math.cos(7.5 * t2));
    const pin = clamp((tau - PIN) / 0.14, 0, 1);
    return {
      zTop: 0.6 * (1 - e), alpha, kappa: curl * (tau < TOUCH ? 0.6 : 1 - 0.4 * Math.exp(-5 * t2)), twist: 0.35 * sign,
      rx: 0, ry: 0, rz: sign * 6 * (1 - e), dx: sign * 0.06 * (1 - e), dy: 0.04 * (1 - e), arch: 0,
      pinOn: tau >= PIN, pinZ: 0.5 * (1 - pin * pin), done: tau > PIN + 0.4,
    };
  }
  // 기록지: 흔들흔들 내려앉고, 닿은 뒤 살짝 미끄러져 멈춰요
  const FALL = 0.62;
  const x = clamp(tau / FALL, 0, 1);
  const e = 1 - Math.pow(1 - x, 2.2);
  const slide = 1 - ease(clamp(tau / (FALL + 0.3), 0, 1));
  return {
    zTop: 0.5 * (1 - e), alpha: 0, kappa: 0, twist: 0,
    rx: 0.22 * (1 - e) * Math.sin(tau * 9), ry: 0.16 * (1 - e) * Math.cos(tau * 7), rz: sign * 5 * (1 - e),
    dx: sign * 0.05 * slide, dy: 0.03 * slide, arch: 0.05 * (1 - e), pinOn: false, pinZ: 0, done: tau > FALL + 0.35,
  };
}
/** 종이 위 한 점(fx, fy: -0.5~0.5)의 자리 (종이 크기 W·H, 기울이기 전) */
function sheetPoint(fx, fy, W, H, pose, kind) {
  if (kind === 'postit') {
    const u = 0.5 - fy;
    // cockle: 벽보처럼 큰 종이는 습기로 살짝 울어 있어요
    const wave = pose.cockle ? pose.cockle * H * 0.012 * Math.sin(fx * 9.1 + fy * 4.3) * Math.sin(fy * 7.7 - fx * 3.1) : 0;
    if (u <= STUCK) return [fx * W, fy * H, pose.zTop + wave];
    const Lf = (1 - STUCK) * H, v = (u - STUCK) / (1 - STUCK);
    const kap = pose.kappa * (1 + pose.twist * fx * 2);
    const a0 = pose.alpha, a1 = pose.alpha + kap * v;
    const along = Math.abs(kap) < 1e-4 ? Lf * v * Math.cos(a0) : Lf * (Math.sin(a1) - Math.sin(a0)) / kap;
    const up = Math.abs(kap) < 1e-4 ? Lf * v * Math.sin(a0) : Lf * (Math.cos(a0) - Math.cos(a1)) / kap;
    return [fx * W, H / 2 - STUCK * H - along, pose.zTop + up + wave];
  }
  return [fx * W, fy * H, pose.zTop + pose.arch * H * 4 * (fx * fx + fy * fy)];
}
/**
 * @param {{ items: { el: HTMLElement, front: HTMLCanvasElement, tilt?: number, delay?: number, pin?: boolean, curl?: number, sign?: number, tapes?: { x: number, y: number, w: number, h: number, rot?: number }[], tapeColor?: string, cockle?: number, kind?: 'postit'|'sheet', shadow?: string, blur?: number }[], start?: number, bake?: boolean, margin?: number }} o
 * bake: 다 붙은 마지막 모습 한 장 (margin만큼 둘레에 압정·그림자 자리를 두고)
 */
export const landSheets = ({ items, start = performance.now(), bake = false, margin = 0 }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 20, 0.42);
  const SEG = 18;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), O = new THREE.Vector3();
  const ONE = new THREE.Vector3(1, 1, 1);
  const sheets = items.map((it, n) => {
    const kind = it.kind ?? 'postit';
    const geo = new THREE.PlaneGeometry(1, 1, SEG, SEG);
    const flat = Float32Array.from(geo.attributes.position.array);
    const tex = textureOf(THREE, it.front);
    const mesh = new THREE.Mesh(geo, paperShine(THREE, tex, THREE.DoubleSide, { transparent: false }));
    const sgeo = new THREE.PlaneGeometry(1, 1, SEG, SEG);
    const sflat = Float32Array.from(sgeo.attributes.position.array);
    const stex = rectShadowTexture(THREE, it.shadow ?? '--color-paper-shadow');
    const shadow = new THREE.Mesh(sgeo, shadowMaterial(THREE, stex));
    shadow.renderOrder = -1;
    stage.scene.add(shadow, mesh);
    let pin = null, pinShadow = null;
    if (it.pin) {
      // 압정 머리: 반짝이는 플라스틱 구슬 + 바닥에 지는 작은 그림자
      pin = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshPhysicalMaterial({
        color: colorOf(THREE, tools, '--color-postit-pin'), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15,
      }));
      pinShadow = softShadow(THREE);
      stage.scene.add(pinShadow, pin);
    }
    // 테이프: 반투명 띠 (벽보 모서리)
    const tapes = (it.tapes ?? []).map((t) => {
      const [r, g, b, a] = tools.cssColor(cssVar(it.tapeColor ?? '--color-poster-tape') || cssVar('--color-gl-glint'));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({
        color: new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace), transparent: true, opacity: Math.max(0.35, a), depthWrite: false,
      }));
      m.renderOrder = 2;
      stage.scene.add(m);
      return { t, m };
    });
    return { it, kind, geo, flat, mesh, sgeo, sflat, shadow, pin, pinShadow, tex, stex, tapes, sign: it.sign ?? (n % 2 ? -1 : 1) };
  });
  const last = Math.max(0, ...items.map((i) => i.delay ?? 0)) / 1000 + 1.1;
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => (performance.now() - start) / 1000 > last,
    update(t, dt, w, h, k, view) {
      const now = bake ? 99 : (performance.now() - start) / 1000;
      for (const S of sheets) {
        const rect = bake ? { left: margin, top: margin, width: w - 2 * margin, height: h - 2 * margin } : layoutRect(S.it.el);
        const P = stage.place(bake ? { left: 0, top: 0, width: w, height: h } : view, rect);
        const tau = now - (S.it.delay ?? 0) / 1000;
        const on = tau >= 0;
        S.mesh.visible = S.shadow.visible = on;
        if (S.pin) S.pin.visible = S.pinShadow.visible = false;
        for (const T of S.tapes) T.m.visible = false;
        if (!on) continue;
        const pose = sheetPose(S.kind, tau, S.sign, S.it.curl ?? (S.kind === 'postit' ? 0.36 : 0));
        const W = P.w, H = P.h;
        // 높이·흔들림은 종이 크기에 비례
        pose.zTop *= H; pose.pinZ *= H;
        pose.cockle = S.it.cockle ?? 0;
        const tilt = bake ? 0 : (S.it.tilt ?? 0);
        E.set(pose.rx, pose.ry, -(tilt + pose.rz) * Math.PI / 180);
        Q.setFromEuler(E);
        M.compose(V.set(P.x + pose.dx * W, P.y + pose.dy * H, 0), Q, ONE);
        const pos = S.geo.attributes.position.array;
        let zMax = 0;
        for (let i = 0; i < pos.length; i += 3) {
          const p = sheetPoint(S.flat[i], S.flat[i + 1], W, H, pose, S.kind);
          V.set(p[0], p[1], p[2]).applyMatrix4(M);
          pos[i] = V.x; pos[i + 1] = V.y; pos[i + 2] = V.z;
          zMax = Math.max(zMax, V.z);
        }
        S.geo.attributes.position.needsUpdate = true;
        S.geo.computeVertexNormals();
        S.geo.computeBoundingSphere();
        // 그림자: 종이 각 점을 빛 방향으로 바닥에 비추고, 높을수록 넓게 번져요
        const blur = (S.it.blur ?? 7) * P.s;
        const sp = S.sgeo.attributes.position.array;
        for (let i = 0; i < sp.length; i += 3) {
          const fx = S.sflat[i] * 2, fy = S.sflat[i + 1] * 2;
          const cx = clamp(fx, -0.5, 0.5), cy = clamp(fy, -0.5, 0.5);
          const p = sheetPoint(cx, cy, W, H, pose, S.kind);
          V.set(p[0], p[1], p[2]).applyMatrix4(M);
          const spread = blur + V.z * 0.7;
          O.set((fx - cx) * 2 * spread, (fy - cy) * 2 * spread, 0).applyQuaternion(Q);
          sp[i] = V.x + SHADOW_DIR[0] * V.z + O.x; sp[i + 1] = V.y + SHADOW_DIR[1] * V.z + O.y; sp[i + 2] = -0.02;
        }
        S.sgeo.attributes.position.needsUpdate = true;
        S.sgeo.computeBoundingSphere();
        S.shadow.material.opacity = 1 - clamp(zMax / H, 0, 0.75);
        // 테이프는 위쪽이 붙은 뒤(압정 대신) 붙어요
        if (pose.pinOn) for (const T of S.tapes) {
          const p = sheetPoint(clamp(T.t.x, -0.5, 0.5), clamp(T.t.y, -0.5, 0.5), W, H, pose, S.kind);
          V.set(T.t.x * W, p[1] + (T.t.y - clamp(T.t.y, -0.5, 0.5)) * H, p[2] + 0.6 * P.s + pose.pinZ * 0.3).applyMatrix4(M);
          T.m.visible = true;
          T.m.position.copy(V);
          T.m.quaternion.copy(Q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -(T.t.rot ?? 0) * Math.PI / 180));
          T.m.scale.set(T.t.w * P.s, T.t.h * P.s, 1);
        }
        if (S.pin && pose.pinOn) {
          const r = 6.5 * P.s;
          const top = sheetPoint(0, 0.5 - 8 / Math.max(1, rect.height), W, H, pose, S.kind);
          V.set(top[0], top[1], top[2] + pose.pinZ + r * 0.55).applyMatrix4(M);
          S.pin.visible = S.pinShadow.visible = true;
          S.pin.scale.set(r, r, r * 0.75);
          S.pin.position.copy(V);
          S.pinShadow.position.set(V.x + SHADOW_DIR[0] * V.z + 0.4 * r, V.y + SHADOW_DIR[1] * V.z - 0.4 * r, -0.015);
          S.pinShadow.scale.set(r * 2.6, r * 2.6, 1);
          S.pinShadow.material.opacity = 1 - clamp(pose.pinZ / H, 0, 0.8);
        }
      }
    },
    dispose() { for (const S of sheets) { S.tex.dispose(); S.stex.dispose(); } },
  };
};

/** 다 붙은 포스트잇 한 장을 3D 그대로 구워서 DOM 자리에 둬요 (말림·압정·그림자까지). margin은 둘레 여유(px) */
export function bakeSheet(el, front, margin, sign = 1, extra = {}) {
  if (typeof extra === 'boolean') extra = { pin: extra }; // false만 넘기면 압정 없이
  const width = (el.offsetWidth || 1) + margin * 2, height = (el.offsetHeight || 1) + margin * 2;
  const image = bakeGl(landSheets({ items: [{ el, front, pin: true, sign, ...extra }], bake: true, margin }), width, height);
  if (!image) return false;
  el.style.setProperty('--p3-img', `url(${image.toDataURL('image/png')})`);
  el.style.setProperty('--p3-pad', `${margin}px`);
  return true;
}

/* ───────── 끝난 모습의 그늘을 DOM 위에 곱하기 ───────── */
/** make로 그린 흰 종이의 빛·그늘을 구워 target의 --p3-shade로 넣어요 */
export function bakeShade(target, make) {
  const { width, height } = layoutRect(target);
  const image = bakeGl(make, width, height);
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


// 3단계 소품(paper3d-b.js)이 같이 쓰는 도구
export { ease, clamp, cssVar, paperStage, textureOf, softShadow, colorOf, underMaterial, paperShine, sheetPoint, SHADOW_DIR, rectShadowTexture, shadowMaterial };

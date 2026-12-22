// @ts-check
/**
 * 이어그리기의 바탕: 김 서린 창문 · 눈밭. (독자 화면과 보며 고치기가 같이 써요)
 *
 *   inkSurface(canvas, 'window' | 'snow', { still })
 *     → { clear(), draw(points, width, end), stop() }   캔버스를 못 쓰는 곳에서는 null
 *   drawDashes(canvas, strokes, kind)                   이어 그릴 곳 점선
 *
 * 색은 css/tokens.css 의 --color-ink-* 에서 읽어요.
 */
import { INK_WIDTH as W, INK_HEIGHT as H, inkCurve } from '../engine/ink.js?v=ink1';

/** 캔버스 한 칸을 몇 점으로 그릴지 (눈밭은 점마다 명암을 계산해서 조금 낮게) */
const SHARP = 2;
const GRAIN = 1.5;

const rand = (i) => { const s = Math.sin(i * 91.7 + 13.1) * 9973.13; return s - Math.floor(s); };
const smooth = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
const layer = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const pen = (canvas, options) => /** @type {CanvasRenderingContext2D | null} */ (canvas.getContext?.('2d', options) ?? null);

/** tokens.css 색 읽기: hex(이름) · alpha(이름, 진하기) · rgb(이름) */
function colors(node) {
  const style = globalThis.getComputedStyle?.(node);
  const hex = (name) => {
    const v = style?.getPropertyValue(`--color-ink-${name}`).trim() ?? '';
    return /^#[0-9a-f]{6}$/i.test(v) ? v : 'gray';
  };
  const alpha = (name, a) => { const v = hex(name); return v === 'gray' ? 'transparent' : v + Math.round(a * 255).toString(16).padStart(2, '0'); };
  const rgb = (name) => { const v = hex(name); return v === 'gray' ? [128, 128, 128] : [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)); };
  return { hex, alpha, rgb };
}

/** 한 번 그린 밤거리와 김은 다시 써요 */
let scenery = null;
function nightWindow(col) {
  if (scenery) return scenery;
  const sharp = layer(W * SHARP, H * SHARP), fogged = layer(W * SHARP, H * SHARP);
  const c = pen(sharp), k = pen(fogged);
  if (!c || !k) return null;
  c.scale(SHARP, SHARP);
  const sky = c.createLinearGradient(0, 0, 0, H);
  [0, 0.55, 0.8, 1].forEach((at, i) => sky.addColorStop(at, col.hex(`sky-${i + 1}`)));
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 9; i++) {
    const w = 34 + rand(i) * 34, x = i * 43 - 12, h = 90 + rand(i + 20) * 150;
    c.fillStyle = col.hex(i % 2 ? 'wall-1' : 'wall-2');
    c.fillRect(x, H - 60 - h, w, h);
    for (let y = 0; y < h - 14; y += 15) {
      for (let n = 0; n < 3; n++) {
        if (rand(i * 50 + y + n * 7) <= 0.62) continue;
        c.fillStyle = col.hex(n % 2 ? 'lamp-1' : 'lamp-2');
        c.fillRect(x + 7 + n * 10, H - 54 - h + y, 5, 7);
      }
    }
  }
  c.fillStyle = col.hex('road');
  c.fillRect(0, H - 60, W, 60);
  for (let i = 0; i < 26; i++) {
    const x = rand(i + 90) * W, y = H - 110 + rand(i + 140) * 96, r = 5 + rand(i + 60) * 13, name = `glow-${i % 4 + 1}`;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col.alpha(name, 0.85));
    g.addColorStop(0.75, col.alpha(name, 0.42));
    g.addColorStop(1, col.alpha(name, 0));
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  // 김: 아주 작게 줄였다가 조금씩 늘려 흐리게 하고, 뿌연 막과 잔 물방울을 얹어요
  let soft = sharp;
  for (const size of [1, 2, 4, 8, 16]) {
    const next = layer(22 * size, 25 * size);
    pen(next)?.drawImage(soft, 0, 0, next.width, next.height);
    soft = next;
  }
  k.drawImage(soft, 0, 0, W * SHARP, H * SHARP);
  k.scale(SHARP, SHARP);
  const veil = k.createLinearGradient(0, 0, 0, H);
  veil.addColorStop(0, col.alpha('fog-1', 0.52));
  veil.addColorStop(1, col.alpha('fog-2', 0.64));
  k.fillStyle = veil;
  k.fillRect(0, 0, W, H);
  const light = col.alpha('light', 0.2), dark = col.alpha('dark', 0.16);
  for (let i = 0; i < 2600; i++) {
    k.fillStyle = i % 4 ? light : dark;
    k.beginPath(); k.arc(rand(i * 2 + 1) * W, rand(i * 3 + 2) * H, 0.35 + rand(i + 5) ** 5 * 1.7, 0, 7); k.fill();
  }
  scenery = { sharp, fogged };
  return scenery;
}

/** 창문: 또렷한 밤거리 위의 김을 지나간 자리만 닦아 내고, 선 끝에서 물방울이 흘러요 */
function windowSurface(canvas, still) {
  canvas.width = W * SHARP;
  canvas.height = H * SHARP;
  const out = pen(canvas), col = colors(canvas), fog = layer(W * SHARP, H * SHARP), f = pen(fog);
  const view = out && f ? nightWindow(col) : null;
  if (!out || !f || !view) return null;
  const drop = { body: col.alpha('dark', 0.55), shine: col.alpha('light', 0.75), edge: col.alpha('light', 0.45) };
  const wipe = [col.alpha('dark', 0.55), col.alpha('dark', 0)];
  let drips = [], beads = [], raf = 0, last = 0, count = 0;

  const dab = (x, y, r) => {
    const g = f.createRadialGradient(x, y, r * 0.62, x, y, r);
    g.addColorStop(0, wipe[0]);
    g.addColorStop(1, wipe[1]);
    f.fillStyle = g;
    f.beginPath(); f.arc(x, y, r, 0, 7); f.fill();
  };
  const bead = (x, y, r) => {
    out.fillStyle = drop.body;
    out.beginPath(); out.ellipse(x, y, r, r * 1.25, 0, 0, 7); out.fill();
    out.fillStyle = drop.shine;
    out.beginPath(); out.arc(x - r * 0.3, y - r * 0.45, r * 0.32, 0, 7); out.fill();
    out.strokeStyle = drop.edge;
    out.lineWidth = 0.8;
    out.beginPath(); out.ellipse(x, y, r, r * 1.25, 0, 0.3, 2.6); out.stroke();
  };
  const show = () => {
    out.setTransform(1, 0, 0, 1, 0, 0);
    out.drawImage(view.sharp, 0, 0);
    out.drawImage(fog, 0, 0);
    out.scale(SHARP, SHARP);
    for (const b of beads) bead(b[0], b[1], b[2]);
    for (const d of drips) bead(d.x, d.y, d.r);
  };
  const flow = (now) => {
    const dt = Math.min(40, Math.max(0, now - last));
    last = now;
    let moving = false;
    for (const d of drips) {
      if (d.wait > 0) { d.wait -= dt; moving = true; continue; }
      if (d.y >= d.to) continue;
      moving = true;
      const next = Math.min(d.to, d.y + dt * d.v * (0.4 + rand(Math.floor(d.y / 9) + d.id)));
      for (let y = d.y; y < next; y += 1) { d.x += Math.sin((y + d.id * 40) / 13) * 0.07; dab(d.x, y, d.r * 0.85); }
      d.y = next;
    }
    show();
    raf = moving ? requestAnimationFrame(flow) : 0;
  };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  return {
    stop,
    clear() {
      stop();
      drips = []; beads = []; count = 0;
      f.setTransform(1, 0, 0, 1, 0, 0);
      f.globalCompositeOperation = 'copy';
      f.drawImage(view.fogged, 0, 0);
      f.globalCompositeOperation = 'destination-out';
      f.scale(SHARP, SHARP);
      show();
    },
    draw(points, width, end = true) {
      for (const [x, y] of points) dab(x, y, width / 2 + 2);
      const p = points[points.length - 1];
      if (end && p) {
        const id = ++count;
        beads.push([p[0] + width * 0.3, p[1] + width * 0.5, 1.5 + rand(id) * 1.2]);
        if (!still && rand(id * 3) > 0.35 && drips.length < 14) {
          drips.push({ id, x: p[0] + (rand(id) - 0.5) * width * 0.5, y: p[1] + width * 0.4, to: Math.min(H + 8, p[1] + 40 + rand(id * 5) * 120),
            r: 2 + rand(id * 7) * 1.3, v: 0.03 + rand(id * 9) * 0.03, wait: 300 });
        }
      }
      show();
      if (!raf && drips.some((d) => d.y < d.to)) { last = performance.now(); raf = requestAnimationFrame(flow); }
    },
  };
}

/** 한 번 만든 눈 높이도 다시 써요 */
let ground = null;
function snowGround(w, h) {
  if (ground) return ground;
  const flat = new Float32Array(w * h), speck = new Float32Array(w * h);
  const dot = (x, y) => rand(x * 1.37 + y * 57.31);
  const cloud = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
    const a = dot(i, j), b = dot(i + 1, j), c = dot(i, j + 1), d = dot(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  let seed = 7;
  const grain = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const i = py * w + px, x = px / GRAIN, y = py / GRAIN;
      flat[i] = 34 * cloud(x / 95, y / 75) + 5 * cloud(x / 17 + 9, y / 15) + 1.5 * cloud(x / 3.5, y / 3.5 + 5) + 0.55 * grain();
      speck[i] = grain();
    }
  }
  ground = { flat, speck };
  return ground;
}

/** 눈밭: 칸마다 눈 높이를 두고, 지나간 자리는 낮추고 가장자리는 올린 뒤 비스듬한 햇빛으로 명암을 매겨요 */
function snowSurface(canvas) {
  const w = Math.round(W * GRAIN), h = Math.round(H * GRAIN), n = w * h;
  canvas.width = w;
  canvas.height = h;
  const out = pen(canvas), img = out?.createImageData?.(w, h);
  if (!out || !img) return null;
  const { flat, speck } = snowGround(w, h);
  const cut = new Float32Array(n), rim = new Float32Array(n), col = colors(canvas);
  const shadow = col.rgb('snow-shade'), sun = col.rgb('snow-light');
  const top = (i) => flat[i] - cut[i] + rim[i] * Math.max(0, 1 - cut[i] / 3);
  const slope = 0.62 * GRAIN / 2;

  function shade(ax, ay, bx, by) {
    const x0 = Math.max(0, Math.floor(ax)), y0 = Math.max(0, Math.floor(ay)), x1 = Math.min(w - 1, Math.ceil(bx)), y1 = Math.min(h - 1, Math.ceil(by));
    if (x1 < x0 || y1 < y0) return;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        // 테두리 한 줄은 안쪽 칸의 기울기를 빌려요
        const i = Math.max(1, Math.min(h - 2, y)) * w + Math.max(1, Math.min(w - 2, x)), o = (y * w + x) * 4;
        const dx = (top(i + 1) - top(i - 1)) * slope, dy = (top(i + w) - top(i - w)) * slope;
        const lit = (dx * 0.62 + dy * 0.5 + 0.6) / Math.sqrt(dx * dx + dy * dy + 1), deep = Math.min(1, cut[i] / 15);
        const k = smooth(lit * 0.92 + 0.22) * (1 - deep * 0.3), glint = speck[i] > 0.9982 && deep < 0.2 ? 26 : 0;
        for (let q = 0; q < 3; q++) img.data[o + q] = shadow[q] + k * (sun[q] - shadow[q]) + glint;
        img.data[o + 3] = 255;
      }
    }
    out.putImageData(img, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
  }
  function press(cx, cy, r) {
    const reach = r * 1.75, depth = 8 + r * 0.42, bank = 2 + r * 0.16;
    for (let y = Math.max(0, Math.floor(cy - reach)); y <= Math.min(h - 1, cy + reach); y++) {
      for (let x = Math.max(0, Math.floor(cx - reach)); x <= Math.min(w - 1, cx + reach); x++) {
        const t = Math.hypot(x - cx, y - cy) / r, i = y * w + x;
        if (t < 1) cut[i] = Math.max(cut[i], depth * smooth((1 - t) * 1.7));
        if (t > 0.8 && t < 1.75) rim[i] = Math.max(rim[i], bank * Math.sin(Math.PI * (t - 0.8) / 0.95) * (0.75 + speck[i] * 0.4));
      }
    }
  }
  return {
    stop() {},
    clear() { cut.fill(0); rim.fill(0); shade(0, 0, w - 1, h - 1); },
    draw(points, width) {
      if (!points.length) return;
      const r = width * GRAIN / 2, m = r * 1.9;
      let a = w, b = h, c = 0, d = 0;
      for (const [px, py] of points) {
        const x = px * GRAIN, y = py * GRAIN;
        press(x, y, r);
        a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y);
      }
      shade(a - m, b - m, c + m, d + m);
    },
  };
}

/**
 * @param {HTMLCanvasElement} canvas 화면에 붙어 있어야 색을 읽어요
 * @param {string} kind
 * @returns {{ clear: () => void, draw: (points: import('../engine/ink.js?v=ink1').Point[], width: number, end?: boolean) => void, stop: () => void } | null}
 */
export function inkSurface(canvas, kind, { still = false } = {}) {
  return kind === 'snow' ? snowSurface(canvas) : windowSurface(canvas, still);
}

/** @param {HTMLCanvasElement} canvas @param {import('../engine/ink.js?v=ink1').Stroke[]} strokes @param {string} kind */
export function drawDashes(canvas, strokes, kind) {
  canvas.width = W * SHARP;
  canvas.height = H * SHARP;
  const c = pen(canvas);
  if (!c) return;
  const col = colors(canvas), snow = kind === 'snow';
  c.scale(SHARP, SHARP);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.setLineDash([1, 9]);
  for (const s of strokes) {
    const path = inkCurve(s.p);
    if (path.length === 1) path.push([path[0][0] + 0.1, path[0][1]]);
    for (const [w, color] of /** @type {Array<[number, string]>} */ ([[5, col.alpha(snow ? 'light' : 'dark', 0.8)], [3, col.hex(snow ? 'dash-snow' : 'dash-window')]])) {
      c.lineWidth = w;
      c.strokeStyle = color;
      c.beginPath();
      path.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.stroke();
    }
  }
}

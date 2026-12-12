/**
 * [효과: 운석 | 크게] 문장
 * 운석이 떨어져 지금 보이는 글에 구멍을 뚫어요. 구멍은 그 글(본문)이 끝날 때까지 남아요 (본문에 붙어서 같이 스크롤).
 * three.js가 되면 입체 돌덩이·불꼬리·충격파, 안 되면 CSS 빛줄기만. 구멍은 어느 쪽이든 같은 그림이에요.
 * 크기: 작게 · 보통 · 크게 · 아주 크게 (구멍 반지름 24 · 40 · 60 · 80px, 화면 폭의 40%까지)
 */
import { el } from '../dom.js';
import { playGl } from '../gl/runtime.js?v=gl12';
import { meteorStrike } from '../gl/meteor3d.js?v=meteor4';
import { cssVar } from '../gl/paper3d.js?v=p3i';

const rand = (a, b) => a + Math.random() * (b - a);
export const METEOR_RADIUS = 40;
const FLY_MS = 850;

/** 들쭉날쭉한 원 둘레 (구멍 가장자리) */
function ragged(n, r, wobble) {
  const ph = [rand(0, 6.28), rand(0, 6.28), rand(0, 6.28)];
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + (Math.sin(a * 3 + ph[0]) * 0.5 + Math.sin(a * 7 + ph[1]) * 0.3 + Math.sin(a * 13 + ph[2]) * 0.2) * wobble + rand(-wobble, wobble) * 0.12;
    return [Math.cos(a) * r * k, Math.sin(a) * r * k];
  });
}
const pathOf = (g, pts, cx, cy) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(cx + x, cy + y) : g.moveTo(cx + x, cy + y)));
  g.closePath();
};

/** 구멍 그림 두 장: 탄 자국·구멍(남음) + 가장자리 불씨(몇 초 뒤 식음) */
function holeCanvases(r) {
  const S = Math.ceil(r * 3.6);
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const make = () => {
    const c = document.createElement('canvas');
    c.width = c.height = Math.round(S * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    return { c, g };
  };
  const cx = S / 2, cy = S / 2;
  const { c: base, g } = make();
  // 1) 둘레 그을음: 번진 자국 + 얼룩
  const soot = g.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 1.75);
  soot.addColorStop(0, cssVar('--color-meteor-char'));
  soot.addColorStop(0.45, cssVar('--color-meteor-char-soft'));
  soot.addColorStop(1, 'transparent');
  g.fillStyle = soot;
  pathOf(g, ragged(48, r * 1.75, 0.18), cx, cy); g.fill();
  g.fillStyle = cssVar('--color-meteor-char-soft');
  for (let i = 0; i < 26; i++) {
    const a = rand(0, Math.PI * 2), d = rand(r * 1.05, r * 1.7);
    g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rand(0.8, 3.2), 0, Math.PI * 2); g.fill();
  }
  // 2) 금: 가장자리에서 바깥으로 뻗는 갈라진 선
  g.strokeStyle = cssVar('--color-meteor-char');
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    let a = rand(0, Math.PI * 2), d = r * 0.95, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    g.lineWidth = rand(0.8, 1.8);
    g.beginPath(); g.moveTo(x, y);
    const len = rand(r * 0.35, r * 0.75);
    for (let s = 0; s < 4; s++) { a += rand(-0.35, 0.35); d += len / 4; x = cx + Math.cos(a) * d; y = cy + Math.sin(a) * d; g.lineTo(x, y); }
    g.stroke();
  }
  // 3) 탄 가장자리 (종이가 오그라든 테)
  const rim = ragged(56, r * 1.04, 0.12);
  const rimGrad = g.createRadialGradient(cx, cy, r * 0.75, cx, cy, r * 1.12);
  rimGrad.addColorStop(0, cssVar('--color-meteor-rim'));
  rimGrad.addColorStop(1, cssVar('--color-meteor-char'));
  g.fillStyle = rimGrad;
  pathOf(g, rim, cx, cy); g.fill();
  // 4) 뚫린 구멍: 깊은 어둠 (안쪽 아래가 살짝 밝은 낭떠러지 느낌 + 아주 희미한 먼 빛)
  const hole = ragged(56, r * 0.86, 0.14);
  const voidGrad = g.createRadialGradient(cx - r * 0.15, cy - r * 0.2, r * 0.05, cx, cy, r * 0.95);
  voidGrad.addColorStop(0, cssVar('--color-meteor-void'));
  voidGrad.addColorStop(0.75, cssVar('--color-meteor-void'));
  voidGrad.addColorStop(1, cssVar('--color-meteor-void-edge'));
  g.fillStyle = voidGrad;
  pathOf(g, hole, cx, cy); g.fill();
  g.save();
  pathOf(g, hole, cx, cy); g.clip();
  g.fillStyle = cssVar('--color-meteor-speck');
  for (let i = 0; i < Math.round(r / 6); i++) {
    g.globalAlpha = rand(0.25, 0.7);
    g.beginPath(); g.arc(cx + rand(-r, r) * 0.6, cy + rand(-r, r) * 0.6, rand(0.4, 1.1), 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  // 안쪽 벽: 위쪽 가장자리 아래로 그늘
  g.strokeStyle = cssVar('--color-meteor-char');
  g.lineWidth = r * 0.16;
  g.translate(0, r * 0.06);
  pathOf(g, hole, cx, cy); g.stroke();
  g.restore();
  // 5) 불씨: 구멍 테두리가 빨갛게 달아올랐다 식어요 (CSS로 서서히 투명)
  const { c: ember, g: e } = make();
  e.shadowColor = cssVar('--color-meteor-ember');
  e.shadowBlur = r * 0.35;
  e.strokeStyle = cssVar('--color-meteor-ember');
  e.lineWidth = Math.max(1.5, r * 0.07);
  pathOf(e, hole, cx, cy); e.stroke();
  e.shadowBlur = 0;
  e.strokeStyle = cssVar('--color-meteor-ember-hot');
  e.lineWidth = Math.max(0.8, r * 0.025);
  e.setLineDash([r * 0.18, r * 0.12]);
  pathOf(e, hole, cx, cy); e.stroke();
  return { base, ember, size: S };
}

/** 본문에 구멍을 붙여요 (본문 기준 자리라 스크롤해도 같은 글자 위) */
export function punchHole(stage, x, y, r) {
  stage.classList.add('mt-host');
  const { base, ember, size } = holeCanvases(r);
  const box = stage.getBoundingClientRect();
  const hole = el('div', { class: 'mt-hole', 'aria-hidden': 'true', vars: {
    '--mt-x': `${(x - box.left - size / 2).toFixed(1)}px`, '--mt-y': `${(y - box.top - size / 2).toFixed(1)}px`, '--mt-size': `${size}px`,
  } });
  base.className = 'mt-base';
  ember.className = 'mt-ember';
  hole.append(base, ember);
  stage.append(hole);
  return hole;
}

/** 지금 화면에 보이는 마지막 글 덩어리 위 한 자리 (스크롤돼도 그 글을 따라가요) */
function pickTarget(stage, r) {
  const top = Math.max(0, document.querySelector('.reader-head')?.getBoundingClientRect().bottom ?? 0) + r;
  const bottom = innerHeight - r - 20;
  // 글자가 있는 덩어리만 (단추·빈 칸·이미 뚫린 구멍 말고). 막 나온 짧은 한 줄보다 그 위의 긴 글을 먼저
  const kids = [...stage.querySelectorAll('p, blockquote, li, h1, h2, h3')].filter((n) => !n.closest('.mt-hole, button, nav')
    && (n.textContent ?? '').trim().length >= 6);
  const seen = (n) => { const b = n.getBoundingClientRect(); return b.height >= 8 && b.bottom >= top && b.top <= bottom; };
  const tall = kids.filter((n) => seen(n) && n.getBoundingClientRect().height >= r * 1.2);
  const pool = tall.length ? tall.slice(-2) : kids.filter(seen).slice(-1);
  for (let i = pool.length - 1 - Math.floor(Math.random() * Math.min(2, pool.length)); i >= 0; i--) {
    const b = pool[i].getBoundingClientRect();
    const fx = rand(0.25, 0.75);
    const fy = b.height > r * 2 ? rand(0.3, 0.7) : 0.5;
    const node = pool[i];
    return () => {
      const n = node.getBoundingClientRect();
      return { x: n.left + n.width * fx, y: Math.min(bottom, Math.max(top, n.top + n.height * fy)) };
    };
  }
  return () => ({ x: innerWidth * rand(0.35, 0.65), y: innerHeight * 0.5 });
}

/**
 * 운석 한 발 (공통): target() 자리로 날아와 부딪히면 host에 구멍을 내요.
 * 돌이 닿을 때(또는 기기가 느려 늦어지면 2초 뒤) 끝나는 약속과, 그림을 치우는 함수를 돌려줘요.
 */
function strike({ target, r, host, glBox = null, onHit = () => {} }) {
  let hit = false, landed = () => {};
  const landing = new Promise((done) => { landed = done; });
  const impact = () => {
    if (hit || !host.isConnected) return;
    hit = true;
    landed();
    const p = target();
    punchHole(host, p.x, p.y, r);
    onHit();
  };
  const gl = playGl(meteorStrike({ target, radius: r, state: { at: null, onImpact: impact } }), 5200, glBox);
  let streak = null;
  if (!gl) {
    // three.js가 안 되면: 빛줄기가 비스듬히 내리꽂히고 번쩍
    const p = target();
    streak = el('div', { class: 'mt-streak', 'aria-hidden': 'true', vars: { '--mt-x': `${p.x}px`, '--mt-y': `${p.y}px`, '--mt-r': `${r}px` } });
    document.body.append(streak);
  }
  // 탭으로 빨리 넘겨도 구멍은 돌이 닿을 때 나요 (독자 화면의 wait 말고 자체 시계)
  const arrived = Promise.race([landing, new Promise((done) => setTimeout(done, gl ? FLY_MS + 2000 : FLY_MS))]).then(impact);
  return { done: arrived, clear: () => { gl?.remove(); streak?.remove(); }, streak: () => streak };
}

const pointOf = (t) => {
  if (typeof t === 'function') return t;
  if (t instanceof Element) return () => { const b = t.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; };
  return () => ({ x: t.x, y: t.y });
};

/**
 * 어디서든 운석 한 발: spawnMeteor(목표) 만 부르면 돼요.
 * target: 요소(가운데를 노려요) | { x, y } 화면 좌표 | () => { x, y }
 * opts.scale: 크기 배수 (1 = 보통), opts.host: 구멍이 붙을 요소 (기본: 목표 요소의 부모 또는 body)
 * 돌이 닿으면 끝나는 약속을 돌려줘요.
 */
export async function spawnMeteor(target, { scale = 1, host = null } = {}) {
  const r = Math.round(Math.min(METEOR_RADIUS * scale, innerWidth * 0.4));
  const box = host ?? (target instanceof Element ? target.parentElement : null) ?? document.body;
  const s = strike({ target: pointOf(target), r, host: box });
  await s.done;
  setTimeout(() => s.streak()?.remove(), 600);
}

/** 운석 한 번 (작품 속 [효과: 운석]): 날아와 부딪히고 구멍을 남겨요. 글은 부딪힌 뒤 조금 있다 이어서 읽어요 */
export async function meteorFall(ctx, scale = 1) {
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); // 같이 나온 문장이 먼저 자리 잡게
  const stage = ctx.stage;
  if (!stage?.isConnected) return;
  const r = Math.round(Math.min(METEOR_RADIUS * scale, innerWidth * 0.4));
  const glBox = ctx.cinematicScroller ?? (ctx.insideScroller ? stage.parentElement : null);
  const s = strike({ target: pickTarget(stage, r), r, host: stage, glBox, onHit: () => {
    stage.classList.remove('fx-shake');
    void stage.offsetWidth;
    stage.classList.add('fx-shake');
    setTimeout(() => stage.classList.remove('fx-shake'), 500);
    ctx.vibrate?.([40, 30, 120]);
  } });
  const unregister = ctx.onDispose?.(s.clear);
  await s.done;
  await ctx.wait(500);
  s.streak()?.remove();
  unregister?.();
}

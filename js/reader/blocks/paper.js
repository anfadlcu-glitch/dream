/**
 * 아날로그 종이 기믹 (9버전) — 외부 라이브러리 없이 CSS 3D·mask·포인터 이벤트만
 *
 *   접힌 쪽지 (note)      정한 방향으로 끌어야 3D로 펼쳐짐. 틀린 방향이면 살짝 흔들리고 안 열림
 *   구겨진 종이 (crumple) 손끝을 따라 주름이 풀림. 탭이나 키보드로 바로 펴기도 가능
 *   비밀 잉크 (ink)       [UV 라이트]/[특수 시약]을 켜고 손가락을 움직이면 닿은 곳만 비밀 글이 보임.
 *                         비밀 글을 1.5초 이상 비추면 '기억의 조각' (수첩 + 변수)
 *
 * 세 블록 모두 엔진에서는 '계속' 버튼 하나짜리 멈춤 블록이에요 (세이브·검사가 그대로 됨).
 * 끄는 영역(.paper-zone)은 touch-action: none → 끄는 동안 화면이 같이 스크롤되지 않아요.
 * 작가 글은 전부 textContent로만 넣어요.
 */
import { el } from '../dom.js';
import { paper3dOk, paintDom, showThrough, frameOf, clipOf, play3d, crumpleSheet, creaseField, foldedNote, bakeShade, plainPaper, afterFonts, hold3d, release3d } from '../gl/paper3d.js?v=fxs2';
import { inkSheet } from '../gl/paper3d-b.js?v=fxs2';

/** 쪽지를 이만큼(px) 이상 끌면 펼쳐짐 */
export const NOTE_OPEN_PX = 70;
export const NOTE_GENTLE_PX = 20;
const NOTE_TAP_PX = 9;

/** 일상 쪽지에선 짧은 탭이나 가볍게 미는 동작이면 열려요. */
export function gentleNoteOpens(dx, dy, travel) {
  const distance = Math.hypot(dx, dy);
  return travel <= NOTE_TAP_PX || distance >= NOTE_GENTLE_PX;
}
/** 구겨진 종이: 한 번 잡아당기거나, 여러 번 문질러 풀 수 있는 거리(px) */
export const CRUMPLE_PULL_PX = 106;
export const CRUMPLE_RUB_PX = 170;
/** 비밀 잉크: 비밀 글 위를 이만큼(ms) 비추면 '기억의 조각' */
export const REVEAL_MS = 1500;
/** 빛·시약이 닿는 원의 반지름(px) */
export const INK_RADIUS = 46;

const ARROWS = { right: '→', left: '←', up: '↑', down: '↓' };
const DIRECTION_WORDS = { right: '오른쪽', left: '왼쪽', up: '위', down: '아래' };

/** 끈 거리를 정한 방향 기준으로: along = 그 방향으로 간 거리, cross = 옆으로 샌 거리 */
export function dragAlong(direction, dx, dy) {
  const along = { right: dx, left: -dx, down: dy, up: -dy }[direction] ?? dx;
  const cross = direction === 'left' || direction === 'right' ? Math.abs(dy) : Math.abs(dx);
  return { along, cross };
}

/** 계속 버튼 (열기 전에는 숨김) */
function continueButton(ctx, getExtra, { hidden = true, text = '계속 읽기' } = {}) {
  const button = el('button', { class: 'btn primary paper-next', type: 'button', text, hidden });
  button.addEventListener('click', () => {
    button.disabled = true;
    ctx.onChoose(0, getExtra());
  });
  return button;
}

/** 손으로 하기 어려운 독자를 위한 대신 버튼 (몇 번 실패하면 나타남) */
function fallbackButton(label, onclick) {
  return el('button', { class: 'btn ghost small paper-fallback', type: 'button', text: label, hidden: true, onclick });
}

function feedback(ctx, ms = 110) {
  ctx.sound?.()?.rustle?.(ms);
}

// ───────────────────────── 접힌 쪽지 ─────────────────────────
export function drawNote(block, ctx) {
  const direction = ARROWS[block.direction] ? block.direction : 'right';
  const title = ctx.text(block.title ?? '');
  const gentle = block.gesture === 'gentle';
  const instruction = gentle ? '살짝 밀거나 눌러서 펼치기' : `${DIRECTION_WORDS[direction]}으로 끌어서 펼치기`;
  const motionOff = ctx.reduceMotion || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const flap = el('div', { class: 'note-flap', 'aria-hidden': 'true' },
    el('div', { class: 'flap-face front paper' },
      title ? el('p', { class: 'note-title', text: title }) : null,
      gentle ? el('i', { class: 'note-crease', 'aria-hidden': 'true' }) : el('span', { class: 'note-hint', text: `${ARROWS[direction]} ${instruction}` }),
    ),
    el('div', { class: 'flap-face back paper' }),
  );
  const inner = el('div', { class: 'note-inner paper' }, el('p', { class: 'note-text', text: ctx.text(block.text ?? '') }));
  const stage = el('div', {
    class: 'paper-zone note-stage', tabindex: '0', role: 'button',
    'aria-label': `접힌 쪽지${title ? ` "${title}"` : ''}. ${gentle ? instruction : `${DIRECTION_WORDS[direction]}으로 끌거나 Enter를 눌러 펼치기`}`,
  }, inner, flap);
  const box = el('section', { class: `b-paper b-note dir-${direction}${gentle ? ' gentle-note' : ''}` }, stage);
  const gentleHint = gentle ? el('p', { class: 'paper-hint', text: instruction }) : null;
  if (gentle) stage.setAttribute('aria-expanded', 'false');

  if (ctx.chosen !== undefined) { // 불러오기: 펼친 모습 그대로
    box.classList.add('open', 'settled');
    stage.removeAttribute('tabindex');
    stage.removeAttribute('role');
    stage.removeAttribute('aria-expanded');
    ctx.append(box);
    return 1;
  }

  let opened = false;
  let misses = 0;
  const nextLabel = gentle && typeof block.nextText === 'string' ? ctx.text(block.nextText.trim().slice(0, 40)) : '';
  const next = continueButton(ctx, () => ({ opened }), { text: nextLabel || '계속 읽기' });
  const fallback = fallbackButton('눌러서 펼치기', () => open());
  if (gentleHint) box.append(gentleHint);
  box.append(fallback, next);
  let settleTimer;
  ctx.onDispose?.(() => clearTimeout(settleTimer));

  const glNote = { fold: 0, dragging: false, openAt: 0 };
  let gl = null;
  const setFold = (v) => {
    glNote.fold = v;
    glNote.dragging = Boolean(stage.classList.contains?.('dragging'));
    stage.style.setProperty('--fold', String(v));
  };
  function open() {
    if (opened) return;
    opened = true;
    glNote.openAt = performance.now();
    stage.classList.remove('dragging');
    box.classList.add('open');
    setFold(1);
    feedback(ctx, 180);
    stage.setAttribute('aria-label', '펼친 쪽지');
    inner.removeAttribute('aria-hidden');
    fallback.hidden = true;
    if (gentleHint) gentleHint.hidden = true;
    if (gentle) stage.setAttribute('aria-expanded', 'true');
    const settle = () => {
      box.classList.add('settled');
      if (gl) { // 3D 쪽지에서 원래 쪽지로 살짝 겹쳐 넘겨요
        box.classList.add('p3-done');
        const handle = gl;
        settleTimer = setTimeout(() => handle.remove(), 240);
      }
      if (gentle) {
        stage.removeAttribute('tabindex');
        stage.removeAttribute('role');
        stage.removeAttribute('aria-expanded');
      }
      next.hidden = false;
      ctx.scroll();
      next.focus({ preventScroll: true });
    };
    if (gentle && motionOff) settle();
    else settleTimer = setTimeout(settle, motionOff ? 0 : (gentle ? 490 : 650));
  }
  function miss() {
    misses += 1;
    if (misses >= 2) fallback.hidden = false;
  }
  function shake() {
    box.classList.remove('wrong');
    void box.offsetWidth; // 애니메이션 다시 시작
    box.classList.add('wrong');
    ctx.vibrate?.([30]);
    miss();
  }

  let start = null;
  stage.addEventListener('pointerdown', (e) => {
    if (opened || start || e.isPrimary === false || e.button > 0) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId, travel: 0 };
    stage.setPointerCapture?.(e.pointerId);
    stage.classList.add('dragging');
  });
  stage.addEventListener('pointermove', (e) => {
    if (!start || opened || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    const distance = Math.hypot(dx, dy);
    start.travel = Math.max(distance, start.travel);
    if (gentle) {
      if (!motionOff) setFold(Math.min(distance / 92, 0.56));
    } else {
      const { along } = dragAlong(direction, dx, dy);
      setFold(Math.max(0, Math.min(along / (NOTE_OPEN_PX * 2.2), 0.45))); // 끄는 만큼 살짝 들림
    }
  });
  const end = (e) => {
    if (!start || opened || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    const travel = Math.max(start.travel, Math.hypot(dx, dy));
    const { along, cross } = dragAlong(direction, dx, dy);
    start = null;
    stage.classList.remove('dragging');
    if (gentle) {
      if (gentleNoteOpens(dx, dy, travel)) return open();
      return setFold(0);
    }
    if (along >= NOTE_OPEN_PX && along > cross) return open();
    setFold(0);
    if (-along > 24 || (cross > 30 && cross > along)) shake(); // 틀린 방향
    else { // 그냥 톡 눌렀으면 방향 안내만 반짝
      box.classList.remove('nudge');
      void box.offsetWidth;
      box.classList.add('nudge');
      miss();
    }
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', (e) => {
    if (!start || e.pointerId !== start.id) return;
    start = null;
    stage.classList.remove('dragging');
    setFold(0);
  });
  if (gentle) stage.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.detail === 0) open(); // assistive activation; physical taps already resolve on pointerup
  });
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      open();
    }
  });
  inner.setAttribute('aria-hidden', 'true');
  ctx.append(box);
  // 진짜 종이처럼: three.js 쪽지를 위에 겹쳐 그려요 (안 되면 원래 CSS 쪽지 그대로)
  if (paper3dOk(ctx) && hold3d(box)) afterFonts(() => {
    if (opened || !box.isConnected || !paper3dOk(ctx)) return release3d(box);
    const front = flap.querySelector('.flap-face.front');
    const frontInk = paintDom(front);
    const back = showThrough(paintDom(flap.querySelector('.flap-face.back'), { ink: false }), paintDom(front, { paper: 'transparent' }), 0.09);
    box.classList.add('p3');
    gl = play3d(foldedNote({ el: inner, inner: paintDom(inner), front: frontInk, back, direction, state: glNote }),
      frameOf(inner, { l: 40, r: 40, t: 40, b: 50 }, clipOf(ctx)),
      () => { gl = null; box.classList.remove('p3', 'p3-done'); });
    if (!gl) box.classList.remove('p3');
  }, box);
  return 1;
}

// ───────────────────────── 구겨진 종이 ─────────────────────────
// 동일한 개수의 꼭짓점: 뭉치의 날카로운 모서리가 하나씩 종이 테두리로 펴져요.
const CRUSHED = [[18, 28], [29, 14], [44, 19], [56, 8], [69, 19], [80, 28], [84, 43], [93, 62],
  [83, 72], [76, 84], [58, 91], [47, 85], [34, 94], [16, 77], [7, 60], [12, 46]];
const OPEN_PAPER = [[0, 1], [26, 0], [50, 1], [75, 0], [99, 1], [100, 25], [99, 47], [100, 73],
  [100, 90], [99, 99], [73, 100], [48, 99], [23, 100], [0, 99], [1, 67], [0, 30]];
const unit = (n) => Math.max(0, Math.min(1, n));

export function crumpleProgress(base, dx, dy, travel) {
  const drift = Math.hypot(dx, dy);
  // 왕복해서 문질러도 풀리되, 손이 반대로 돌아간다고 다시 원상 복구하지는 않아요.
  return unit(base + Math.max(drift / CRUMPLE_PULL_PX, travel / CRUMPLE_RUB_PX));
}

export function crumpleFrame(progress, dx = 0, dy = 0) {
  const p = unit(progress);
  const points = CRUSHED.map(([x, y], i) => {
    const [openX, openY] = OPEN_PAPER[i];
    return `${(x + (openX - x) * p).toFixed(2)}% ${(y + (openY - y) * p).toFixed(2)}%`;
  });
  // 건너편 접힌 부분이 중심을 잡고, 손에 가까운 부분이 먼저 끌려 나오는 감각.
  const tug = (delta) => Math.max(-22, Math.min(22, delta * 0.31));
  return {
    '--crumple-outline': `polygon(${points.join(', ')})`,
    '--crumple-scale-x': String((0.48 + 0.52 * p).toFixed(3)),
    '--crumple-scale-y': String((0.83 + 0.17 * p).toFixed(3)),
    '--crumple-x': `${tug(dx)}px`,
    '--crumple-y': `${tug(dy)}px`,
    '--crumple-turn': `${-13 * (1 - p) + tug(dx) * 0.2}deg`,
    '--crumple-facets': String(0.95 - 0.71 * p),
    '--crumple-creases': String(1 - 0.43 * p),
  };
}

export function drawCrumple(block, ctx) {
  const restored = ctx.chosen !== undefined;
  const motionOff = ctx.reduceMotion || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const text = el('p', { class: 'crumple-text', tabindex: '-1', text: ctx.text(block.text ?? ''), hidden: !restored });
  const corner = el('span', { class: 'crumple-corner', 'aria-hidden': 'true', hidden: restored });
  const sheet = el('div', { class: 'crumple-sheet paper' },
    el('div', { class: 'crumple-creases', 'aria-hidden': 'true' }),
    el('div', { class: 'crumple-facets', 'aria-hidden': 'true' }),
    corner,
    text,
  );
  const stage = el('div', { class: 'crumple-stage paper-zone', 'data-state': restored ? 'open' : 'closed' }, sheet);
  const box = el('section', { class: 'b-paper b-crumple', ...(motionOff ? { 'data-no-motion': true } : {}) }, stage);
  const glSheet = { p: 0, dx: 0, dy: 0, moving: false };
  let gl = null;
  const frame = (p, dx = 0, dy = 0) => {
    Object.assign(glSheet, { p, dx, dy, moving: Boolean(stage.classList.contains?.('pulling')) });
    for (const [key, value] of Object.entries(crumpleFrame(p, dx, dy))) stage.style.setProperty(key, value);
  };

  if (restored) {
    frame(1);
    text.removeAttribute('tabindex');
    box.classList.add('crumple-restored');
    ctx.append(box);
    return 1;
  }

  const grip = el('button', { class: 'crumple-grip', type: 'button', 'aria-label': '구겨진 종이를 펼치기' });
  stage.append(grip);
  const hint = el('p', { class: 'paper-hint', 'aria-live': 'polite',
    text: motionOff ? '종이를 펼치면 안쪽 글씨를 읽을 수 있어요.' : '종이 모서리를 끌어당기거나 손끝으로 문질러 펴 보세요.',
  });
  const direct = el('button', { class: 'btn ghost small crumple-direct', type: 'button',
    text: '눌러서 펼치기', onclick: () => reveal(),
  });
  const next = continueButton(ctx, () => ({ opened: true }));
  box.append(hint, direct, next);
  frame(0);

  let progress = 0;
  let opened = false;
  let gesture = null;
  let swallowDragClick = false;
  let soundAt = -Infinity;

  function reveal() {
    if (opened) return;
    opened = true;
    stage.dataset.state = 'open';
    stage.classList.remove('pulling');
    grip.hidden = direct.hidden = corner.hidden = true;
    frame(1);
    text.hidden = false;
    next.hidden = false;
    hint.textContent = '종이를 펼쳤어요.';
    if (!motionOff && !ctx.instant) {
      const sounds = ctx.sound?.();
      if (typeof sounds?.paperUnfurl === 'function') sounds.paperUnfurl();
      else sounds?.rustle?.(210);
    }
    if (gl) settle3d();
    // 긴 원고에서 다음 단추로 스크롤해 첫 줄을 건너뛰지 않도록, 펼친 글의 시작에 초점을 잡아요.
    text.removeAttribute('aria-hidden');
    text.focus({ preventScroll: true });
    const rect = text.getBoundingClientRect();
    if (rect.top < 48 || rect.top > (globalThis.innerHeight ?? 0) - 100) text.scrollIntoView({ block: 'start' });
  }

  grip.addEventListener('click', (e) => {
    e.stopPropagation();
    if (swallowDragClick && e.detail > 0) {
      swallowDragClick = false;
      return;
    }
    reveal();
  });

  grip.addEventListener('pointerdown', (e) => {
    if (opened || motionOff || gesture || e.button !== 0 || e.isPrimary === false) return;
    swallowDragClick = false;
    gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY,
      travel: 0, rustle: 0, peak: progress };
    try { grip.setPointerCapture(e.pointerId); } catch { /* 테스트 등 실제 포인터가 없는 경우 */ }
    stage.classList.add('pulling');
  });
  function pull(e) {
    if (!gesture || gesture.id !== e.pointerId || opened) return;
    const { x, y, lastX, lastY } = gesture;
    const dx = e.clientX - x;
    const dy = e.clientY - y;
    gesture.travel += Math.hypot(e.clientX - lastX, e.clientY - lastY);
    gesture.lastX = e.clientX;
    gesture.lastY = e.clientY;
    gesture.peak = Math.max(gesture.peak, crumpleProgress(progress, dx, dy, gesture.travel));
    frame(gesture.peak, dx, dy);
    const now = performance.now();
    if (gesture.peak < 1 && gesture.travel - gesture.rustle > 34 && now - soundAt > 145 && !ctx.instant) {
      soundAt = now;
      gesture.rustle = gesture.travel;
      ctx.sound?.()?.rustle?.(70);
    }
  }
  grip.addEventListener('pointermove', pull);
  grip.addEventListener('pointerup', (e) => {
    if (!gesture || gesture.id !== e.pointerId) return;
    pull(e);
    const drag = gesture;
    gesture = null;
    stage.classList.remove('pulling');
    if (drag.travel < 9) {
      frame(progress);
      return; // 일반 탭과 키보드는 네이티브 버튼의 click에서 열어요.
    }
    swallowDragClick = true;
    progress = drag.peak;
    if (progress >= 1) reveal();
    else {
      frame(progress);
      hint.textContent = '접힌 부분이 조금 풀렸어요. 한 번 더 끌어당겨 보세요.';
    }
  });
  function cancel(e) {
    if (!gesture || gesture.id !== e.pointerId) return;
    gesture = null;
    stage.classList.remove('pulling');
    frame(progress);
  }
  grip.addEventListener('pointercancel', cancel);
  grip.addEventListener('lostpointercapture', cancel);
  ctx.append(box);

  // 진짜 종이처럼: 주름진 three.js 종이를 위에 겹쳐 그려요. 다 펴면 남은 주름 그늘을 원래 종이에 얹고 넘겨요.
  const creases = creaseField();
  let settleTimer = 0;
  ctx.onDispose?.(() => clearTimeout(settleTimer));
  function settle3d() {
    settleTimer = setTimeout(() => {
      const rect = sheet.getBoundingClientRect();
      if (bakeShade(sheet, crumpleSheet({ el: sheet, paper: plainPaper(rect.width, rect.height), state: { p: 1, dx: 0, dy: 0 }, creases, bake: true }))) box.classList.add('p3-shade');
      box.classList.add('p3-done');
      const handle = gl;
      settleTimer = setTimeout(() => handle?.remove(), 240);
    }, 760);
  }
  // 종이를 다 편 크기로 자리를 잡고 (투명), 글씨는 3D 종이에만 보여요
  const unhold = () => { release3d(box); if (!opened) text.hidden = true; text.removeAttribute('aria-hidden'); };
  if (paper3dOk(ctx) && hold3d(box)) {
    text.hidden = false;
    text.setAttribute('aria-hidden', 'true');
  }
  if (box.classList.contains('p3')) afterFonts(() => {
    if (opened || !box.isConnected || !paper3dOk(ctx)) return unhold();
    const paper = paintDom(sheet, { ink: false });
    const ink = paintDom(sheet, { paper: 'transparent' });
    gl = play3d(crumpleSheet({ el: sheet, paper, ink, state: glSheet, creases }),
      frameOf(sheet, { l: 50, r: 50, t: 50, b: 60 }, clipOf(ctx)),
      () => {
        gl = null;
        box.classList.remove('p3', 'p3-done');
        if (!opened) text.hidden = true;
        text.removeAttribute('aria-hidden');
      });
    if (!gl) { box.classList.remove('p3'); text.hidden = true; text.removeAttribute('aria-hidden'); }
  }, box);
  return 1;
}

// ───────────────────────── 비밀 잉크 ─────────────────────────
const TOOL_LABELS = { uv: ['UV 라이트 비추기', 'UV 라이트 끄기'], reagent: ['특수 시약 바르기', '시약 그만 바르기'] };
/** 시약 자국은 최대 이만큼만 남김 (오래된 자국부터 마름) */
export const MAX_STAINS = 60;

/** 마스크 하나: 그 자리에 둥근 구멍 (가장자리는 부드럽게) */
export function spot(x, y, r = INK_RADIUS) {
  return `radial-gradient(circle ${Math.round(r)}px at ${Math.round(x)}px ${Math.round(y)}px, black 0, black 45%, transparent 100%)`;
}

export function drawInk(block, ctx) {
  const tool = TOOL_LABELS[block.tool] ? block.tool : 'uv';
  const surface = el('p', { class: 'ink-surface', text: ctx.text(block.text ?? '') });
  const secret = el('p', { class: 'ink-secret', text: ctx.text(block.secret ?? '') });
  const light = el('div', { class: 'ink-light', 'aria-hidden': 'true' });
  const paperEl = el('div', { class: 'paper ink-paper' }, surface, secret, light);
  const stage = el('div', { class: 'paper-zone ink-stage' }, paperEl);
  const box = el('section', { class: `b-paper b-ink tool-${tool}` }, stage);

  if (ctx.chosen !== undefined) {
    if (ctx.revealed) box.classList.add('all-lit');
    else secret.setAttribute('aria-hidden', 'true');
    ctx.append(box);
    return 1;
  }

  let on = false;
  let revealed = false;
  let litMs = 0;
  let lastAt = 0;
  let down = false;
  const stains = [];
  // 3D: 빛 자리·켜짐·전체 비추기 / 시약 자국 다시 그리기
  const glInk = { x: 0, y: 0, on: 0, all: 0, dirty: false, moving: false, drying: false };
  const toggle = el('button', { class: 'line-btn ink-tool', type: 'button', 'aria-pressed': 'false', text: TOOL_LABELS[tool][0] });
  const status = el('p', { class: 'paper-hint', 'aria-live': 'polite', text: tool === 'uv' ? '빛을 켜고 종이 위를 손가락으로 천천히 움직여 보세요.' : '시약을 켜고 종이를 손가락으로 문질러 보세요.' });
  const allLit = fallbackButton('잘 안 되면 전체 비추기', () => {
    box.classList.add('all-lit');
    glInk.all = 1;
    allLit.hidden = true;
    remember();
  });
  allLit.hidden = false;
  const next = continueButton(ctx, () => ({ revealed }), { hidden: false });
  box.append(el('div', { class: 'ink-tools' }, toggle, allLit), status, next);
  secret.setAttribute('aria-hidden', 'true'); // 비추기 전에는 화면 읽기 프로그램에도 숨김

  function remember() {
    if (revealed) return;
    revealed = true;
    secret.removeAttribute('aria-hidden');
    box.classList.add('memorized');
    status.textContent = block.memory ? `${ctx.text(block.memory)} — 수첩에 저장했어요` : '비밀 글을 읽었어요';
    ctx.vibrate?.([20, 40, 20]);
  }

  toggle.addEventListener('click', () => {
    on = !on;
    toggle.setAttribute('aria-pressed', String(on));
    toggle.textContent = TOOL_LABELS[tool][on ? 1 : 0];
    box.classList.toggle('tool-on', on);
    if (!on && tool === 'uv') hideLight();
  });

  function hideLight() {
    if (tool !== 'uv') return;
    secret.style.removeProperty('--ink-mask');
    light.style.removeProperty('--light-x');
    box.classList.remove('lit');
    glInk.on = 0;
  }

  /** 포인터 위치 → 비밀 글 마스크 + 빛(또는 젖은 자국) */
  function paint(e) {
    const s = secret.getBoundingClientRect();
    const p = paperEl.getBoundingClientRect();
    const sx = e.clientX - s.left;
    const sy = e.clientY - s.top;
    if (tool === 'uv') {
      secret.style.setProperty('--ink-mask', spot(sx, sy));
      light.style.setProperty('--light-x', `${Math.round(e.clientX - p.left)}px`);
      light.style.setProperty('--light-y', `${Math.round(e.clientY - p.top)}px`);
      box.classList.add('lit');
      glInk.x = e.clientX - p.left; glInk.y = e.clientY - p.top; glInk.on = 1; glInk.moving = true;
    } else {
      const lastStain = stains.at(-1);
      if (!lastStain || Math.hypot(lastStain.sx - sx, lastStain.sy - sy) > 10) {
        stains.push({ sx, sy, px: e.clientX - p.left, py: e.clientY - p.top, r: INK_RADIUS * (0.75 + Math.random() * 0.4), at: performance.now() });
        glInk.dirty = true;
        if (stains.length > MAX_STAINS) stains.shift(); // 오래된 자국은 마름
        secret.style.setProperty('--ink-mask', stains.map((t) => spot(t.sx, t.sy, t.r)).join(', '));
        light.style.setProperty('--wet-mask', stains.map((t) => spot(t.px, t.py, t.r * 1.1)).join(', '));
        box.classList.add('lit');
      }
    }
    // 비밀 글 위를 비춘 시간 재기
    const over = e.clientX > s.left - INK_RADIUS / 2 && e.clientX < s.right + INK_RADIUS / 2
      && e.clientY > s.top - INK_RADIUS / 2 && e.clientY < s.bottom + INK_RADIUS / 2;
    const now = performance.now();
    if (over && lastAt) litMs += Math.min(now - lastAt, 100);
    lastAt = now;
    if (!revealed && litMs >= REVEAL_MS) remember();
  }

  stage.addEventListener('pointerdown', (e) => {
    if (!on) {
      status.textContent = `먼저 [${TOOL_LABELS[tool][0]}]를 눌러 주세요.`;
      toggle.classList.remove('nudge');
      void toggle.offsetWidth;
      toggle.classList.add('nudge');
      return;
    }
    down = true;
    lastAt = 0;
    stage.setPointerCapture?.(e.pointerId);
    paint(e);
  });
  stage.addEventListener('pointermove', (e) => {
    // 손가락은 누른 채로, 마우스는 올려만 둬도 빛이 따라감 (시약은 누른 채로만 발림)
    if (!on || (!down && (e.pointerType !== 'mouse' || tool === 'reagent'))) return;
    paint(e);
  });
  const lift = (e) => {
    down = false;
    lastAt = 0;
    if (e.pointerType !== 'mouse') hideLight();
  };
  stage.addEventListener('pointerup', lift);
  stage.addEventListener('pointercancel', lift);
  stage.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { lastAt = 0; hideLight(); } });

  ctx.append(box);
  // 진짜처럼: UV는 어두운 방의 보라 빛 웅덩이에서 잉크가 형광으로 빛나고, 시약은 젖은 자리가 어둡게 번들거리며 글이 배어 나와요
  if (paper3dOk(ctx) && hold3d(box)) afterFonts(() => {
    if (!box.isConnected || !paper3dOk(ctx)) return release3d(box);
    const paper = paintDom(paperEl, { scale: 1.5 });
    // 비밀 글만 따로: 잠깐 보이게 해서 그려요
    secret.style.setProperty('opacity', '1');
    const only = paintDom(secret, { paper: 'transparent', scale: 1.5 });
    secret.style.removeProperty('opacity');
    const secretInk = document.createElement('canvas');
    secretInk.width = paper.width; secretInk.height = paper.height;
    const pr = paperEl.getBoundingClientRect(), sr = secret.getBoundingClientRect();
    secretInk.getContext('2d').drawImage(only, (sr.left - pr.left) * 1.5, (sr.top - pr.top) * 1.5);
    const wet = document.createElement('canvas');
    wet.width = Math.max(1, Math.round(pr.width)); wet.height = Math.max(1, Math.round(pr.height));
    glInk.all = box.classList.contains('all-lit') ? 1 : 0;
    let gl = null;
    const end = () => { box.classList.add('p3-done'); setTimeout(() => gl?.remove(), 240); };
    gl = play3d(inkSheet({ el: paperEl, paper, secret: secretInk, wet, tool, state: glInk, stains, scale: 1 }),
      frameOf(paperEl, { l: 4, r: 4, t: 4, b: 4 }, clipOf(ctx)), () => { gl = null; box.classList.remove('p3', 'p3-done'); });
    if (!gl) return box.classList.remove('p3');
    // 다 읽고 넘어가면 DOM 종이로 돌려줘요
    next.addEventListener('click', end, { once: true });
  }, box);
  return 1;
}

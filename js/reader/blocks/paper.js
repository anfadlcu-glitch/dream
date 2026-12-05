/**
 * 아날로그 종이 기믹 (9버전) — 외부 라이브러리 없이 CSS 3D·mask·포인터 이벤트만
 *
 *   접힌 쪽지 (note)      정한 방향으로 끌어야 3D로 펼쳐짐. 틀린 방향이면 살짝 흔들리고 안 열림
 *   구겨진 종이 (crumple) 탭하거나 문지를 때마다 뭉치 → 반쯤 → 다 펴진 편지지 (3단계)
 *   비밀 잉크 (ink)       [UV 라이트]/[특수 시약]을 켜고 손가락을 움직이면 닿은 곳만 비밀 글이 보임.
 *                         비밀 글을 1.5초 이상 비추면 '기억의 조각' (수첩 + 변수)
 *
 * 세 블록 모두 엔진에서는 '계속' 버튼 하나짜리 멈춤 블록이에요 (세이브·검사가 그대로 됨).
 * 끄는 영역(.paper-zone)은 touch-action: none → 끄는 동안 화면이 같이 스크롤되지 않아요.
 * 작가 글은 전부 textContent로만 넣어요.
 */
import { el } from '../dom.js';

/** 쪽지를 이만큼(px) 이상 끌면 펼쳐짐 */
export const NOTE_OPEN_PX = 70;
/** 구겨진 종이: 펴지는 단계 수 (0 = 뭉치, 3 = 다 펴짐) */
export const CRUMPLE_STEPS = 3;
/** 문지르기: 손가락이 이만큼(px) 움직일 때마다 한 단계 */
export const RUB_PX = 90;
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
function continueButton(ctx, getExtra, { hidden = true } = {}) {
  const button = el('button', { class: 'btn primary paper-next', type: 'button', text: '계속 읽기', hidden });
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
  const flap = el('div', { class: 'note-flap', 'aria-hidden': 'true' },
    el('div', { class: 'flap-face front paper' },
      title ? el('p', { class: 'note-title', text: title }) : null,
      el('span', { class: 'note-hint', text: `${ARROWS[direction]} ${DIRECTION_WORDS[direction]}으로 끌어서 펼치기` }),
    ),
    el('div', { class: 'flap-face back paper' }),
  );
  const inner = el('div', { class: 'note-inner paper' }, el('p', { class: 'note-text', text: ctx.text(block.text ?? '') }));
  const stage = el('div', {
    class: 'paper-zone note-stage', tabindex: '0', role: 'button',
    'aria-label': `접힌 쪽지${title ? ` "${title}"` : ''}. ${DIRECTION_WORDS[direction]}으로 끌거나 Enter를 눌러 펼치기`,
  }, inner, flap);
  const box = el('section', { class: `b-paper b-note dir-${direction}` }, stage);

  if (ctx.chosen !== undefined) { // 불러오기: 펼친 모습 그대로
    box.classList.add('open', 'settled');
    stage.removeAttribute('tabindex');
    stage.removeAttribute('role');
    ctx.append(box);
    return 1;
  }

  let opened = false;
  let misses = 0;
  const next = continueButton(ctx, () => ({ opened }));
  const fallback = fallbackButton('눌러서 펼치기', () => open());
  box.append(fallback, next);

  const setFold = (v) => stage.style.setProperty('--fold', String(v));
  function open() {
    if (opened) return;
    opened = true;
    stage.classList.remove('dragging');
    box.classList.add('open');
    setFold(1);
    feedback(ctx, 180);
    stage.setAttribute('aria-label', '펼친 쪽지');
    inner.removeAttribute('aria-hidden');
    fallback.hidden = true;
    setTimeout(() => {
      box.classList.add('settled');
      next.hidden = false;
      ctx.scroll();
      next.focus({ preventScroll: true });
    }, ctx.reduceMotion ? 0 : 650);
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
    if (opened) return;
    start = { x: e.clientX, y: e.clientY };
    stage.setPointerCapture?.(e.pointerId);
    stage.classList.add('dragging');
  });
  stage.addEventListener('pointermove', (e) => {
    if (!start || opened) return;
    const { along } = dragAlong(direction, e.clientX - start.x, e.clientY - start.y);
    setFold(Math.max(0, Math.min(along / (NOTE_OPEN_PX * 2.2), 0.45))); // 끄는 만큼 살짝 들림
  });
  const end = (e) => {
    if (!start || opened) return;
    const { along, cross } = dragAlong(direction, e.clientX - start.x, e.clientY - start.y);
    start = null;
    stage.classList.remove('dragging');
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
  stage.addEventListener('pointercancel', () => { start = null; stage.classList.remove('dragging'); setFold(0); });
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      open();
    }
  });
  inner.setAttribute('aria-hidden', 'true');
  ctx.append(box);
  return 1;
}

// ───────────────────────── 구겨진 종이 ─────────────────────────
export function drawCrumple(block, ctx) {
  const text = el('p', { class: 'crumple-text', text: ctx.text(block.text ?? '') });
  const sheet = el('div', { class: 'crumple-sheet paper' }, text, el('div', { class: 'crumple-creases', 'aria-hidden': 'true' }));
  const stage = el('div', {
    class: 'paper-zone crumple-stage', 'data-step': '0', tabindex: '0', role: 'button',
    'aria-label': '구겨진 종이. 여러 번 탭하거나 문질러서 펴기',
  }, sheet);
  const hint = el('p', { class: 'paper-hint', 'aria-live': 'polite', text: `탭하거나 문질러서 펴 보세요 (0 / ${CRUMPLE_STEPS})` });
  const box = el('section', { class: 'b-paper b-crumple' }, stage, hint);

  if (ctx.chosen !== undefined) {
    stage.dataset.step = String(CRUMPLE_STEPS);
    stage.removeAttribute('tabindex');
    stage.removeAttribute('role');
    hint.remove();
    ctx.append(box);
    return 1;
  }

  let step = 0;
  const next = continueButton(ctx, () => ({ opened: step >= CRUMPLE_STEPS }));
  box.append(next);
  text.setAttribute('aria-hidden', 'true');

  function smooth() {
    if (step >= CRUMPLE_STEPS) return;
    step += 1;
    stage.dataset.step = String(step);
    feedback(ctx, 90 + step * 30);
    ctx.vibrate?.([12]);
    if (step >= CRUMPLE_STEPS) {
      hint.textContent = '다 펼쳤어요';
      text.removeAttribute('aria-hidden');
      stage.setAttribute('aria-label', '펼친 편지');
      setTimeout(() => {
        next.hidden = false;
        ctx.scroll();
      }, ctx.reduceMotion ? 0 : 450);
    } else {
      hint.textContent = `조금 더! (${step} / ${CRUMPLE_STEPS})`;
    }
  }

  // 탭 = 한 단계, 문지르기 = 손가락이 RUB_PX 움직일 때마다 한 단계
  let last = null;
  let travel = 0;
  let moved = 0;
  stage.addEventListener('pointerdown', (e) => {
    last = { x: e.clientX, y: e.clientY };
    travel = 0;
    moved = 0;
    stage.setPointerCapture?.(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!last) return;
    const d = Math.hypot(e.clientX - last.x, e.clientY - last.y);
    last = { x: e.clientX, y: e.clientY };
    travel += d;
    moved += d;
    if (travel >= RUB_PX) {
      travel = 0;
      smooth();
    }
  });
  stage.addEventListener('pointerup', () => {
    if (last && moved < 10) smooth(); // 거의 안 움직였으면 탭
    last = null;
  });
  stage.addEventListener('pointercancel', () => { last = null; });
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      smooth();
    }
  });
  ctx.append(box);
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
  const toggle = el('button', { class: 'line-btn ink-tool', type: 'button', 'aria-pressed': 'false', text: TOOL_LABELS[tool][0] });
  const status = el('p', { class: 'paper-hint', 'aria-live': 'polite', text: tool === 'uv' ? '빛을 켜고 종이 위를 손가락으로 천천히 움직여 보세요.' : '시약을 켜고 종이를 손가락으로 문질러 보세요.' });
  const allLit = fallbackButton('잘 안 되면 전체 비추기', () => {
    box.classList.add('all-lit');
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
    } else {
      const lastStain = stains.at(-1);
      if (!lastStain || Math.hypot(lastStain.sx - sx, lastStain.sy - sy) > 10) {
        stains.push({ sx, sy, px: e.clientX - p.left, py: e.clientY - p.top, r: INK_RADIUS * (0.75 + Math.random() * 0.4) });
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
  return 1;
}

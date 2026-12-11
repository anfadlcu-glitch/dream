// 짧은 독자 제스처로 두 번째 층을 연 뒤 읽기 흐름에 돌아갑니다.
import { el } from '../dom.js';
import { paper3dOk, paintDom, mirrored, frameOf, clipOf, play3d, flipCard, afterFonts, hold3d, release3d } from '../gl/paper3d.js?v=p3b';

/** 뒷면 줄무늬(.tc-flip .tc-veil)를 3D 종이 그림에도 똑같이: 안쪽 여백 8px 16px, 아래에서부터 27px마다 1px 줄 + 왼쪽 세로줄 */
function veilLines(surface) {
  const edge = getComputedStyle(surface).borderTopColor;
  return (g, w, h) => {
    g.save();
    g.globalAlpha = 0.58;
    g.fillStyle = edge;
    for (let y = h - 8 - 27; y >= 8; y -= 27) g.fillRect(16, y + 1, w - 32, 1);
    g.fillRect(16, 8, 1, h - 16);
    g.restore();
  };
}

const LOOKS = {
  flip: { kind: '양면 기록', hint: '밀어서 뒤집기', button: '뒷면 보기' },
  impress: { kind: '지워진 흔적', hint: '잠깐 눌러 빛에 비추기', button: '빛에 비추기' },
  glass: { kind: '김 서린 유리', hint: '한 번 쓸어서 닦기', button: '유리 닦기' },
};

const HOLD_MS = 420;
const HOLD_RADIUS = 18;

export function tactileGestureCompletes(style, dx, dy, width) {
  if (style === 'flip') return Math.abs(dx) >= Math.max(32, Math.min(62, width * 0.14)) && Math.abs(dx) > Math.abs(dy);
  if (style === 'glass') return Math.hypot(dx, dy) >= Math.max(30, Math.min(56, width * 0.13));
  return false;
}

// 일부 모바일 브라우저는 직전 드래그 직후의 합성 click을 없애요.
// 이 경우에는 버튼 안에서 끝난 짧은 터치만 쓰고, 마우스/키보드는 네이티브 click을 받습니다.
function activate(button, callback) {
  let start = null;
  button.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'touch' && ev.isPrimary) start = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
  });
  button.addEventListener('pointercancel', () => { start = null; });
  button.addEventListener('pointerup', (ev) => {
    if (start?.id !== ev.pointerId) return;
    const drag = Math.hypot(ev.clientX - start.x, ev.clientY - start.y);
    start = null;
    if (drag < 12 && !button.disabled && !button.hidden) callback();
  });
  button.addEventListener('click', (ev) => {
    ev.stopPropagation();
    callback();
  });
}

export function drawTactile(block, ctx) {
  const style = Object.hasOwn(LOOKS, block.style) ? block.style : 'flip';
  const { kind, hint, button } = LOOKS[style];
  const title = el('p', { class: 'tc-kind', text: kind });
  const front = el('p', { class: 'tc-front', text: ctx.text(block.front ?? '') });
  const back = el('p', { class: 'tc-back', hidden: true, text: ctx.text(block.back ?? '') });
  // aria-hidden이고 탭 순서에도 없는 시각 효과; 정보는 장식이 아닌 본문에서 제공합니다.
  const veil = el('span', { class: 'tc-veil', 'aria-hidden': 'true' });
  const surface = el('div', { class: 'tc-surface' }, front, back, veil);
  const card = el('section', { class: `b-tactile tc-${style}${ctx.reduceMotion ? ' tc-still' : ''}`, 'aria-label': kind }, title, surface);

  if (ctx.instant) {
    if (ctx.chosen !== undefined) {
      card.classList.add('tc-open', 'tc-still');
      front.hidden = true;
      back.hidden = false;
    }
    ctx.append(card);
    return 1;
  }

  const instruction = el('p', { class: 'tc-hint', text: hint });
  const shortcut = el('button', { class: 'btn ghost tc-open-btn', type: 'button', text: button });
  const next = el('button', { class: 'btn primary tc-next', type: 'button', text: '계속 읽기', hidden: true });
  const actions = el('div', { class: 'tc-actions' }, shortcut, next);
  card.append(instruction, actions);

  let open = false;
  let progressed = false;
  let grip = null;
  let holdTimer = null;

  function release() {
    const id = grip?.id;
    grip = null;
    clearTimeout(holdTimer);
    holdTimer = null;
    if (id !== undefined && surface.hasPointerCapture?.(id)) surface.releasePointerCapture(id);
    card.classList.remove('tc-touching');
    surface.style.removeProperty('--tc-tilt');
    if (!open) surface.style.removeProperty('--tc-reach');
  }

  let gl = null;
  const glCard = { flipAt: 0 };
  function reveal(fromButton = false) {
    if (open || !card.isConnected) return;
    open = true;
    if (gl) {
      glCard.flipAt = performance.now();
      card.classList.add('tc-still'); // 3D가 뒤집으니 CSS 뒤집기는 안 해요
      setTimeout(() => {
        card.classList.add('p3-done');
        setTimeout(() => gl?.remove(), 240);
      }, 640);
    }
    release();
    card.classList.add('tc-open');
    front.hidden = true;
    back.hidden = false;
    instruction.hidden = true;
    shortcut.hidden = true;
    next.hidden = false;
    if (fromButton) next.focus({ preventScroll: true });
    ctx.scroll();
  }

  function point(ev, initial) {
    const rect = surface.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const xp = Math.max(0, Math.min(100, (ev.clientX - rect.left) / rect.width * 100));
    const yp = Math.max(0, Math.min(100, (ev.clientY - rect.top) / rect.height * 100));
    surface.style.setProperty('--tc-x', `${xp.toFixed(1)}%`);
    surface.style.setProperty('--tc-y', `${yp.toFixed(1)}%`);
    if (initial) surface.style.setProperty('--tc-reach', style === 'glass' ? '18px' : '100px');
  }

  surface.addEventListener('pointerdown', (ev) => {
    if (open || grip || !ev.isPrimary || ev.button !== 0) return;
    grip = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, width: surface.getBoundingClientRect().width };
    surface.setPointerCapture?.(ev.pointerId);
    card.classList.add('tc-touching');
    point(ev, true);
    if (style === 'impress') holdTimer = setTimeout(() => reveal(), HOLD_MS);
  });
  surface.addEventListener('pointermove', (ev) => {
    if (open || grip?.id !== ev.pointerId) return;
    const dx = ev.clientX - grip.x;
    const dy = ev.clientY - grip.y;
    if (style === 'impress' && Math.hypot(dx, dy) > HOLD_RADIUS) {
      release();
      return;
    }
    point(ev, false);
    if (style === 'flip' && !ctx.reduceMotion) surface.style.setProperty('--tc-tilt', `${Math.max(-32, Math.min(32, dx / 2)).toFixed(1)}deg`);
    if (style === 'glass') surface.style.setProperty('--tc-reach', `${Math.min(36, 18 + Math.hypot(dx, dy) / 2).toFixed(1)}px`);
    if (tactileGestureCompletes(style, dx, dy, grip.width)) reveal();
  });
  surface.addEventListener('pointerup', (ev) => {
    if (!grip || grip.id !== ev.pointerId) return;
    const { x, y, width } = grip;
    if (tactileGestureCompletes(style, ev.clientX - x, ev.clientY - y, width)) reveal();
    else release();
  });
  for (const ev of ['pointercancel', 'lostpointercapture']) {
    surface.addEventListener(ev, (event) => { if (grip?.id === event.pointerId) release(); });
  }
  // 포인터 동작 뒤 생기는 click이 다음 지문 탭으로 처리되지 않게 합니다.
  surface.addEventListener('click', (ev) => ev.stopPropagation());
  surface.addEventListener('contextmenu', (ev) => { if (!open) ev.preventDefault(); });
  shortcut.addEventListener('click', () => reveal(true));
  activate(next, () => {
    if (!open || progressed) return;
    progressed = true;
    next.setAttribute('aria-disabled', 'true');
    // 원래 터치에 뒤따르는 click의 표적은 잠깐 유지해 다음 지문으로 새지 않게 해요.
    setTimeout(() => { next.hidden = true; }, 350);
    ctx.onChoose(0);
  });

  ctx.append(card);
  // 진짜 종이처럼: 손끝을 따라 휘며 기울다가 한 번에 뒤집히는 three.js 카드 (안 되면 원래 CSS 카드)
  if (style === 'flip' && paper3dOk(ctx) && hold3d(card)) afterFonts(() => {
    if (open || !card.isConnected || !paper3dOk(ctx)) return release3d(card);
    const decorate = veilLines(surface);
    const frontInk = paintDom(surface, { decorate });
    // 뒷면 그림: 잠깐 뒷면 글로 바꿔 그린 뒤 되돌려요 (그 사이 화면은 안 그려져요)
    front.hidden = true; back.hidden = false;
    const backInk = paintDom(surface, { decorate, paper: getComputedStyle(document.body).getPropertyValue('--color-paper-receipt-bg').trim() || undefined });
    front.hidden = false; back.hidden = true;
    gl = play3d(flipCard({ el: surface, front: frontInk, back: mirrored(backInk), state: glCard }),
      frameOf(surface, { l: 40, r: 40, t: 40, b: 50 }, clipOf(ctx)),
      () => { gl = null; card.classList.remove('p3', 'p3-done'); });
    if (!gl) card.classList.remove('p3');
  }, card);
  return 1;
}

// 짧은 독자 제스처로 두 번째 층을 연 뒤 읽기 흐름에 돌아갑니다.
import { el } from '../dom.js';
import { paper3dOk, paintDom, mirrored, frameOf, clipOf, play3d, flipCard, afterFonts, hold3d, release3d } from '../gl/paper3d.js?v=fxs2';
import { impressSheet, bakeDents, softenInk, glassPane, bakeLayer } from '../gl/paper3d-b.js?v=fxs2';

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
    glLight.holding = false;
    if (!open) glLight.rake = 0;
    wipeLast = null;
    surface.style.removeProperty('--tc-tilt');
    if (!open) surface.style.removeProperty('--tc-reach');
  }

  let gl = null;
  const glCard = { flipAt: 0 };
  // 눌린 글씨: 빛이 오는 자리·낮게 비춘 정도 / 김 서린 유리: 닦은 자국·흘러내리는 물방울
  const glLight = { x: 0, y: 0, rake: 0, holding: false, sweepAt: 0 };
  const glGlass = { dirty: false, drips: [], mixAt: 0, openAt: 0 };
  let wipe = null, wipeLast = null;
  function reveal(fromButton = false) {
    if (open || !card.isConnected) return;
    open = true;
    if (gl && style === 'flip') {
      glCard.flipAt = performance.now();
      card.classList.add('tc-still'); // 3D가 뒤집으니 CSS 뒤집기는 안 해요
      setTimeout(() => {
        card.classList.add('p3-done');
        setTimeout(() => gl?.remove(), 240);
      }, 640);
    }
    if (gl && style === 'impress') {
      // 빛이 비스듬히 한 번 쓸고 지나간 뒤, 홈 그늘을 구워 DOM 종이에 남겨요
      glLight.sweepAt = performance.now(); glLight.rake = 1; glLight.holding = false;
      setTimeout(() => {
        if (dents && bakeDents(surface, dents)) card.classList.add('p3-shade');
        card.classList.add('p3-done');
        setTimeout(() => { glLight.sweepAt = 0; gl?.remove(); }, 240);
      }, 1000);
    }
    if (gl && style === 'glass') {
      // 뒤 글로 바뀌고, 가운데가 맑게 닦이며 위쪽 가장자리에서 물방울이 흘러내려요. 끝난 모습은 구워 둬요
      const now = performance.now();
      glGlass.mixAt = glGlass.openAt = now;
      const w = surface.offsetWidth, h = surface.offsetHeight;
      for (let i = 0; i < 5; i++) {
        glGlass.drips.push({
          x: w * (0.08 + 0.2 * i + Math.random() * 0.12), y: h * (0.12 + Math.random() * 0.08), r: 2 + Math.random() * 2.2,
          at: now + 150 + Math.random() * 900, speed: 18 + Math.random() * 60, stop: 0.15 + Math.random() * 0.55,
        });
      }
      glGlass.drips.splice(0, Math.max(0, glGlass.drips.length - 8));
      setTimeout(() => {
        const layer = el('span', { class: 'p3-layer', 'aria-hidden': 'true' });
        surface.append(layer);
        if (bakeLayer(surface, layer, glassPane({ el: surface, front: glassFront, back: glassBack, wipe, state: glGlass, bake: true }), 0)) {
          layer.style.setProperty('--p3-pad', '1px');
          card.classList.add('p3-img');
        } else layer.remove();
        card.classList.add('p3-done');
        setTimeout(() => gl?.remove(), 240);
      }, 2600);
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
    glLight.x = ev.clientX - rect.left; glLight.y = ev.clientY - rect.top;
    if (gl && style === 'glass' && wipe) wipeAt(ev.clientX - rect.left, ev.clientY - rect.top);
    if (initial) surface.style.setProperty('--tc-reach', style === 'glass' ? '18px' : '100px');
  }

  surface.addEventListener('pointerdown', (ev) => {
    if (open || grip || !ev.isPrimary || ev.button !== 0) return;
    grip = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, width: surface.getBoundingClientRect().width };
    surface.setPointerCapture?.(ev.pointerId);
    card.classList.add('tc-touching');
    point(ev, true);
    if (style === 'impress') { glLight.holding = true; glLight.rake = 1; holdTimer = setTimeout(() => reveal(), HOLD_MS); }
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

  /** 유리 닦기: 손끝 자리에 부드러운 원을 이어 그려요. 가끔 닦인 아래 가장자리에서 물방울이 생겨 흘러요 */
  function wipeAt(x, y) {
    const g = wipe.getContext('2d');
    const r = 19;
    const from = wipeLast ?? { x, y };
    const steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / 6));
    for (let i = 1; i <= steps; i++) {
      const px = from.x + (x - from.x) * i / steps, py = from.y + (y - from.y) * i / steps;
      const grad = g.createRadialGradient(px, py, r * 0.4, px, py, r);
      grad.addColorStop(0, 'white'); grad.addColorStop(1, 'transparent');
      g.fillStyle = grad; g.fillRect(px - r, py - r, r * 2, r * 2);
    }
    wipeLast = { x, y };
    glGlass.dirty = true;
    if (Math.random() < 0.08 && glGlass.drips.length < 8) glGlass.drips.push({ x, y: y + r * 0.8, r: 2.2 + Math.random() * 1.4, at: performance.now(), speed: 30 + Math.random() * 30 });
  }

  let dents = null, glassFront = null, glassBack = null;
  ctx.append(card);
  /** 뒷면 글로 잠깐 바꿔 그린 뒤 되돌려요 (그 사이 화면은 안 그려져요) */
  const paintBack = (opts) => {
    front.hidden = true; back.hidden = false;
    try { return paintDom(surface, opts); } finally { front.hidden = false; back.hidden = true; }
  };
  // 눌린 글씨: 정면 빛에선 거의 안 보이고, 손끝 쪽에서 낮게 비춘 빛에 홈이 드러나요
  if (style === 'impress' && paper3dOk(ctx) && hold3d(card)) afterFonts(() => {
    if (open || !card.isConnected || !paper3dOk(ctx)) return release3d(card);
    const paper = paintDom(surface, { scale: 1.5 });
    dents = softenInk(softenInk(paintBack({ paper: 'transparent', scale: 1.5 }), 1.2), 1.2);
    gl = play3d(impressSheet({ el: surface, paper, dents, state: glLight }), frameOf(surface, { l: 8, r: 8, t: 8, b: 8 }, clipOf(ctx)),
      () => { gl = null; card.classList.remove('p3', 'p3-done'); });
    if (!gl) card.classList.remove('p3');
  }, card);
  // 김 서린 유리: 뿌연 김과 물방울, 닦은 자리만 맑아요
  if (style === 'glass' && paper3dOk(ctx) && hold3d(card)) afterFonts(() => {
    if (open || !card.isConnected || !paper3dOk(ctx)) return release3d(card);
    glassFront = paintDom(surface, { grain: false });
    glassBack = paintBack({ grain: false });
    wipe = document.createElement('canvas');
    wipe.width = Math.max(1, surface.offsetWidth); wipe.height = Math.max(1, surface.offsetHeight);
    gl = play3d(glassPane({ el: surface, front: glassFront, back: glassBack, wipe, state: glGlass }), frameOf(surface, { l: 4, r: 4, t: 4, b: 4 }, clipOf(ctx)),
      () => { gl = null; card.classList.remove('p3', 'p3-done'); });
    if (!gl) card.classList.remove('p3');
  }, card);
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

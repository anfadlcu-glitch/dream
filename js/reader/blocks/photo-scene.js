/**
 * A writer-owned image can be read as-is or play a short, optional reveal.
 * Only the final image receives a description; tiles and masked layers are decorative.
 */
import { el } from '../dom.js';

const labels = {
  pieces: ['사진 조각', '사진 조각을 탭하거나 Enter로 돌려 원래 위치에 맞춰 보세요.'],
  blur: ['흐릿한 사진', '사진 위를 좌우로 문지르면 초점이 또렷해져요.'],
  frost: ['서리 낀 사진', '사진 위를 좌우로 문질러 서리를 걷어 보세요.'],
  wipe: ['가려진 사진', '가려진 면을 좌우로 밀어 사진을 드러내 보세요.'],
};
export const PHOTO_GRID = 10;
export const PHOTO_REVEAL_CELLS = 52;
export const PHOTO_START_TURNS = Object.freeze([1, 3, 2, 1]);

export const turnPhotoPiece = (turn) => (turn + 1) % 4;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

/** Interpolate a fast swipe so no patches between native pointer events are missed. */
export function photoStrokeCells(from, to, size = PHOTO_GRID) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = clamp(Math.ceil(distance * size * 2), 1, size * 4);
  const occupied = new Set();
  for (let i = 0; i <= steps; i++) {
    const x = clamp(Math.floor((from.x + (to.x - from.x) * i / steps) * size), 0, size - 1);
    const y = clamp(Math.floor((from.y + (to.y - from.y) * i / steps) * size), 0, size - 1);
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
      if (x + dx >= 0 && x + dx < size && y + dy >= 0 && y + dy < size) occupied.add((y + dy) * size + x + dx);
    }
  }
  return occupied;
}

function scrubZone(viewport, update) {
  let active = null;
  let last = null;
  function sample(event) {
    const { left, top, width, height } = viewport.getBoundingClientRect();
    if (!width || !height) return;
    const point = { x: clamp((event.clientX - left) / width, 0, 1), y: clamp((event.clientY - top) / height, 0, 1) };
    update(photoStrokeCells(last || point, point));
    last = point;
  }
  viewport.addEventListener('pointerdown', (event) => {
    if (active !== null || event.button !== 0) return;
    active = event.pointerId;
    try { viewport.setPointerCapture?.(active); } catch { /* capture can fail on interrupted touches */ }
    sample(event);
  });
  viewport.addEventListener('pointermove', (event) => {
    if (event.pointerId === active) sample(event);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    viewport.addEventListener(type, (event) => {
      if (event.pointerId !== active) return;
      if (type === 'pointerup') sample(event);
      active = null;
      last = null;
    });
  }
}

export function drawImageScene(block, ctx) {
  const name = Object.hasOwn(labels, block.style) ? block.style : 'plain';
  const interactive = name !== 'plain';
  const completed = interactive && ctx.instant && ctx.chosen !== undefined;
  const shouldPause = interactive && !completed;
  const asset = ctx.story?.assets?.[block.asset];
  const caption = ctx.text(block.text || '');
  const alt = ctx.text(asset?.alt || '');
  const src = asset?.data;
  const hasImage = typeof src === 'string' && /^data:image\/(?:png|jpeg|webp|avif);base64,/i.test(src);
  const viewport = el('div', { class: 'ps-view' });
  const picture = el('img', { class: 'ps-original', alt: '', draggable: 'false', decoding: 'async', 'aria-hidden': 'true' });
  viewport.append(picture);
  const description = el('figcaption', { class: 'ps-caption', hidden: true });
  const card = el('figure', {
    class: 'b-image-scene',
    'data-photo-style': name,
    'data-photo-motion': ctx.reduceMotion ? 'reduced' : null,
  }, viewport, description);
  let found = false;
  let missing = !hasImage;
  let sentChoice = false;
  let grid = null;
  const heading = el('p', { class: 'ps-heading', text: labels[name]?.[0] || '사진' });
  const instruction = el('p', { class: 'ps-instruction', text: labels[name]?.[1] || '' });
  const status = el('p', { class: 'ps-status', role: 'status' });
  const reveal = el('button', { class: 'btn ghost ps-reveal', type: 'button', text: '사진 한 번에 보기' });
  const proceed = el('button', { class: 'btn primary ps-next', type: 'button', text: '계속 읽기', hidden: true });
  const controls = el('div', { class: 'ps-controls' }, reveal, proceed);
  if (shouldPause) {
    card.prepend(heading);
    card.append(instruction, status, controls);
  }
  if (shouldPause) viewport.addEventListener('click', (event) => {
    if (!sentChoice) event.stopPropagation();
  });
  if (!shouldPause) status.hidden = true;

  function finish(moveFocus = false) {
    if (found && !missing) return;
    found = true;
    card.dataset.photoOpen = 'true';
    instruction.hidden = true;
    reveal.hidden = true;
    grid?.remove();
    if (missing) {
      viewport.hidden = true;
      description.textContent = [...new Set([caption, alt].filter(Boolean))].join('\n') || '사진을 불러올 수 없어요.';
      description.hidden = false;
      if (shouldPause) status.textContent = '사진 대신 설명을 확인할 수 있어요.';
    } else {
      picture.alt = alt || (caption ? '' : '이야기 속 사진');
      picture.removeAttribute('aria-hidden');
      if (caption) {
        description.textContent = caption;
        description.hidden = false;
      }
      if (shouldPause) status.textContent = '사진이 드러났어요.';
    }
    if (shouldPause) {
      proceed.hidden = false;
      if (moveFocus) proceed.focus({ preventScroll: true });
    }
    if (shouldPause) ctx.scroll?.();
  }
  reveal.addEventListener('click', () => finish(true));
  proceed.addEventListener('click', () => {
    if (!found || sentChoice) return;
    sentChoice = true;
    instruction.remove();
    status.remove();
    controls.remove();
    ctx.onChoose(0);
  });
  picture.addEventListener('error', () => {
    missing = true;
    const wasFocused = card.contains(document.activeElement);
    finish(wasFocused);
  }, { once: true });
  picture.addEventListener('load', () => {
    if (interactive && name !== 'pieces' && picture.naturalWidth && picture.naturalHeight) {
      viewport.style.setProperty('--ps-ratio', String(clamp(picture.naturalWidth / picture.naturalHeight, 0.8, 2)));
    }
    if (shouldPause) ctx.scroll?.();
  }, { once: true });

  if (!shouldPause || missing) finish();
  else if (name === 'pieces') {
    const turns = [...PHOTO_START_TURNS];
    grid = el('div', { class: 'ps-puzzle', role: 'group', 'aria-label': '돌릴 수 있는 사진 조각 4개' });
    for (let i = 0; i < 4; i++) {
      const crop = el('span', { class: 'ps-crop', 'aria-hidden': 'true' },
        el('img', { src, alt: '', draggable: 'false', decoding: 'async' }));
      const piece = el('button', { class: 'ps-piece', type: 'button', 'data-piece': i + 1 }, crop);
      function update() {
        const angle = turns[i] * 90;
        piece.style.setProperty('--ps-turn', `${angle}deg`);
        piece.setAttribute('data-aligned', String(angle === 0));
        piece.setAttribute('aria-label', `사진 조각 ${i + 1}: ${angle ? angle + '도 돌아감' : '바르게 맞춤'}. 탭하여 돌리기`);
      }
      piece.addEventListener('click', () => {
        turns[i] = turnPhotoPiece(turns[i]);
        update();
        const aligned = turns.filter((x) => !x).length;
        if (aligned === 4) finish(true);
        else status.textContent = `4개 중 ${aligned}개를 맞췄어요.`;
      });
      update();
      grid.append(piece);
    }
    viewport.append(grid);
  } else {
    viewport.classList.add('ps-scrub');
    const cleared = new Set();
    let progress = 0;
    let announced = 0;
    const cells = [];
    if (name !== 'blur') {
      grid = el('div', { class: 'ps-mask', 'aria-hidden': 'true' });
      for (let i = 0; i < PHOTO_GRID ** 2; i++) {
        const cell = el('span', { class: 'ps-cell' });
        cells.push(cell);
        grid.append(cell);
      }
      viewport.append(grid);
    }
    scrubZone(viewport, (indices) => {
      if (found) return;
      for (const i of indices) {
        cleared.add(i);
        cells[i]?.classList.add('ps-erased');
      }
      if (cleared.size >= PHOTO_REVEAL_CELLS) {
        finish();
        return;
      }
      progress = cleared.size / PHOTO_REVEAL_CELLS;
      viewport.style.setProperty('--ps-blur', `${Math.round(25 * (1 - progress))}px`);
      const mark = Math.floor(progress * 4) * 25;
      if (mark > announced) {
        announced = mark;
        status.textContent = `사진을 ${mark}% 드러냈어요.`;
      }
    });
  }
  if (hasImage) picture.src = src;
  ctx.append(card);
  return 1;
}

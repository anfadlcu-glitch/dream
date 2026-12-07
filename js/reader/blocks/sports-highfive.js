// An offered palm from the original pen-and-ink hand illustration.
import { el } from '../dom.js';

import { inkSheet, inkView } from './court-hand-art.js';
const SWIPE_UP_PX = 40;
const CONTACT_MS = 285;
let sequence = 0;

function palmDrawing() {
  return inkView('0 55 500 910', 'sp-five-art', inkSheet());
}

export function drawHighfive(block, ctx) {
  const id = `sp-five-hint-${++sequence}`;
  const character = block.character ? ctx.text(ctx.character?.(block.character)?.name || block.character) : '';
  const title = character ? `${character}의 하이파이브` : '하이파이브';
  const card = el('section', { class: 'sp-five-card', 'aria-label': title },
    el('header', { class: 'sp-five-header' },
      el('span', { class: 'sp-five-kicker', text: 'COURT / HIGH FIVE', 'aria-hidden': 'true' }),
      el('h3', { text: title })),
    block.prompt ? el('p', { class: 'sp-five-prompt', text: ctx.text(block.prompt) }) : null);
  const gesture = el('div', { class: 'sp-five-gesture', 'aria-hidden': 'true' },
    el('span', { class: 'sp-five-ripple' }),
    palmDrawing());
  const hint = el('p', { id, class: 'sp-five-hint', text: '손바닥에서 위로 쓸어 올려요.' });
  const alternate = el('button', { class: 'sp-five-alternate', type: 'button', 'aria-describedby': id, text: '손 마주치기' });
  const outcome = el('p', { class: 'sp-five-result', role: 'status', hidden: true });

  function markContact() {
    card.dataset.contact = 'true';
    hint.hidden = alternate.hidden = true;
    outcome.hidden = false;
    outcome.textContent = ctx.text(block.text || '손바닥이 맞닿았다.');
  }

  card.addEventListener('click', (event) => event.stopPropagation());
  card.append(gesture, ctx.instant ? null : hint, ctx.instant ? null : alternate, outcome);
  if (ctx.instant) {
    if (ctx.chosen === 0) markContact();
    ctx.append(card);
    return 1;
  }

  let drag = null;
  let settled = false;
  let timer = null;
  const reduceMotion = () => Boolean(ctx.reduceMotion || ctx.readAll || ctx.skipping?.()
    || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  function reset(pointerId = drag?.id) {
    drag = null;
    gesture.classList.remove('sp-five-dragging');
    gesture.style.removeProperty('--sp-five-lift');
    if (pointerId !== undefined && gesture.hasPointerCapture?.(pointerId)) {
      try { gesture.releasePointerCapture?.(pointerId); } catch { /* already released */ }
    }
  }

  function finish(event) {
    if (settled) return;
    settled = true;
    reset();
    const still = reduceMotion();
    markContact();
    if (!ctx.readAll && !ctx.skipping?.()) ctx.playHighfiveContact?.(event);
    if (!still) {
      card.classList.add('sp-five-struck');
      ctx.vibrate?.(25);
    }
    const advance = () => {
      dispose?.();
      if (card.isConnected) ctx.onChoose(0);
    };
    if (still) advance();
    else timer = setTimeout(advance, CONTACT_MS);
  }

  const dispose = ctx.onDispose?.(() => { reset(); clearTimeout(timer); });
  gesture.addEventListener('pointerdown', (event) => {
    if (settled || drag || event.isPrimary === false || event.button !== 0) return;
    event.preventDefault();
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    gesture.classList.add('sp-five-dragging');
    try { gesture.setPointerCapture?.(event.pointerId); } catch { /* optional input API */ }
  });
  gesture.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId || reduceMotion()) return;
    const lift = Math.max(0, Math.min(14, (drag.y - event.clientY) * .3));
    gesture.style.setProperty('--sp-five-lift', `-${Math.round(lift)}px`);
  });
  gesture.addEventListener('pointerup', (event) => {
    if (drag?.id !== event.pointerId) return;
    const dy = drag.y - event.clientY;
    const dx = Math.abs(drag.x - event.clientX);
    if (dy >= SWIPE_UP_PX && dy >= dx * .65) finish(event);
    else reset();
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    gesture.addEventListener(type, (event) => { if (drag?.id === event.pointerId) reset(); });
  }
  gesture.addEventListener('contextmenu', (event) => event.preventDefault());
  alternate.addEventListener('click', finish);
  ctx.prepareHighfiveContact?.();
  ctx.append(card);
  return 1;
}

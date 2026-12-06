// A small offered palm, sketched in ink. Author text is never parsed as SVG.
import { el } from '../dom.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const SWIPE_UP_PX = 40;
const CONTACT_MS = 230;
let sequence = 0;

function palmDrawing() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  for (const [key, value] of Object.entries({
    viewBox: '0 0 220 210', class: 'sp-five-art', 'aria-hidden': 'true', focusable: 'false',
  })) svg.setAttribute(key, value);
  const paths = [
    ['sp-five-palm', 'M130 208 L121 190 C110 184 91 176 77 162 L45 132 Q38 123 42 116 Q46 109 55 112 L80 128 Q84 131 87 128 L48 73 Q42 64 48 58 Q54 52 62 58 L100 101 L74 43 Q70 32 78 28 Q86 23 91 33 L118 86 L109 34 Q107 23 115 20 Q125 17 129 29 L145 88 L149 48 Q150 37 159 38 Q168 38 168 49 L169 109 Q169 115 175 115 L183 100 Q190 90 198 94 Q207 98 201 109 L185 144 Q181 157 175 170 L187 190 Z'],
    ['sp-five-shade', 'M163 52 L168 49 L169 109 Q169 115 175 115 L183 100 Q190 90 198 94 Q203 96 203 101 Q195 104 193 109 L178 139 Q173 158 169 170 L181 191 L187 190 L175 170 Q181 157 185 144 L201 109 Q207 98 198 94 Q190 90 183 100 L175 115 Q169 115 169 109 L168 49 Q168 38 159 38 Q150 37 149 48 L145 88 L151 93 Z'],
    ['sp-five-seam', 'M83 128 Q104 127 114 149 M90 118 Q106 111 117 113 M124 101 Q141 99 151 112 M112 124 Q135 112 151 122 M104 143 Q125 141 141 155 M169 118 Q159 137 159 157 M129 168 Q139 171 150 168 M123 187 Q148 183 176 172 M70 73 L67 82 M87 55 L83 64 M123 49 L113 52 M155 63 L167 66'],
    ['sp-five-motion-line', 'M28 102 L15 95 M36 86 L26 69 M173 24 L184 16'],
  ];
  for (const [name, d] of paths) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('class', name);
    svg.append(path);
  }
  return svg;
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

  function finish() {
    if (settled) return;
    settled = true;
    reset();
    const still = reduceMotion();
    markContact();
    if (!still) {
      card.classList.add('sp-five-struck');
      ctx.thrillerSound?.('highfive-clap');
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
    if (dy >= SWIPE_UP_PX && dy >= dx * .65) finish();
    else reset();
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    gesture.addEventListener(type, (event) => { if (drag?.id === event.pointerId) reset(); });
  }
  gesture.addEventListener('contextmenu', (event) => event.preventDefault());
  alternate.addEventListener('click', finish);
  ctx.append(card);
  return 1;
}

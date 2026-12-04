/**
 * 장소: 📍 폐병원 3층 · 오후 11:42
 * { type: 'location', place, time?, text? }
 */
import { el } from '../dom.js';

export function drawLocation(block, ctx) {
  ctx.append(el('section', { class: `b-location${ctx.instant ? '' : ' enter'}`, 'aria-label': '장소' },
    el('span', { class: 'lc-pin', 'aria-hidden': 'true', text: '📍' }),
    el('div', {},
      el('strong', { class: 'lc-place', text: ctx.text(block.place || '어딘가') }),
      block.time ? el('small', { class: 'lc-time', text: ctx.text(block.time) }) : null,
      block.text ? el('p', { class: 'lc-text', text: ctx.text(block.text) }) : null,
    ),
  ));
}

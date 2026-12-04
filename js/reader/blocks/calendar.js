/**
 * 달력 한 장: 날짜가 넘어갈 때
 * { type: 'calendar', date: '6월 12일', weekday?: '수', weather?: '☂', text?: 'D-100' }
 */
import { el } from '../dom.js';

export function drawCalendar(block, ctx) {
  ctx.append(el('section', { class: `b-calendar${ctx.instant ? '' : ' enter'}`, 'aria-label': '날짜' },
    el('div', { class: 'cal-top' },
      el('span', { text: block.weekday ? `${ctx.text(block.weekday)}요일` : ' ' }),
      block.weather ? el('span', { class: 'cal-weather', text: ctx.text(block.weather) }) : null,
    ),
    el('strong', { class: 'cal-date', text: ctx.text(block.date || '오늘') }),
    block.text ? el('p', { class: 'cal-text', text: ctx.text(block.text) }) : null,
  ));
}

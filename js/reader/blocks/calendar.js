/**
 * 달력 한 장: 날짜가 넘어갈 때
 * { type: 'calendar', date: '6월 12일', weekday?: '수', weather?: '☂', text?: 'D-100' }
 * 3D가 되면: 어제 장(하루 앞 날짜)이 아래 모서리부터 들려 위에서 뜯겨 날아가고, 오늘 장이 드러나요.
 */
import { el } from '../dom.js';
import { paper3dOk, paintDom, frameOf, clipOf, afterFonts, hold3d, release3d } from '../gl/paper3d.js?v=fxs2';
import { playTimed, calendarTear, previousPage, paperBack } from '../gl/paper3d-c.js?v=fxs2';

const NBSP = ' ';

export function drawCalendar(block, ctx) {
  const weekday = el('span', { text: block.weekday ? `${ctx.text(block.weekday)}요일` : ' ' });
  const date = el('strong', { class: 'cal-date', text: ctx.text(block.date || '오늘') });
  const note = block.text ? el('p', { class: 'cal-text', text: ctx.text(block.text) }) : null;
  const sec = el('section', { class: `b-calendar${ctx.instant ? '' : ' enter'}`, 'aria-label': '날짜' },
    el('div', { class: 'cal-top' },
      weekday,
      block.weather ? el('span', { class: 'cal-weather', text: ctx.text(block.weather) }) : null,
    ),
    date,
    note,
  );
  ctx.append(sec);
  if (paper3dOk(ctx) && hold3d(sec)) afterFonts(() => {
    if (!sec.isConnected || !paper3dOk(ctx)) return release3d(sec);
    const under = paintDom(sec);
    // 어제 장: 글만 잠깐 바꿔 그리고 바로 되돌려요 (그 사이 화면은 안 그려져요)
    const prev = previousPage({ date: date.textContent, weekday: block.weekday ? ctx.text(block.weekday) : '', text: note?.textContent ?? '' });
    const saved = [weekday.textContent, date.textContent, note?.textContent];
    let front;
    try {
      weekday.textContent = prev.weekday ? `${prev.weekday}요일` : ' ';
      date.textContent = prev.date || NBSP;
      if (note) note.textContent = prev.text || NBSP;
      front = paintDom(sec);
    } finally {
      weekday.textContent = saved[0]; date.textContent = saved[1];
      if (note) note.textContent = saved[2];
    }
    const back = paperBack(front, getComputedStyle(sec).backgroundColor, 0.1);
    const h = sec.offsetHeight;
    playTimed(sec, calendarTear({ el: sec, front, back, under, state: { at: performance.now() } }), frameOf(sec, { l: 60, r: 140, t: h + 80, b: 40 }, clipOf(ctx)), 1100, {
      quiet: [[sec, ['enter']]],
    });
  }, sec);
}

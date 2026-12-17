import { el } from '../dom.js';

const hotelField = /^(?:호텔|숙박|체크인|체크아웃|체류|객실|일정|투숙)/;

export function drawTravelReveal(block, ctx) {
  const rows = (Array.isArray(block.rows) ? block.rows : []).filter(row => row?.label || row?.value);
  const text = v => ctx.text(String(v ?? ''));
  const fields = set => set.length ? el('dl', { class: 'tr-fields' }, ...set.flatMap(row => [
    el('dt', { text: text(row.label) }), el('dd', { text: text(row.value) }),
  ])) : null;
  const hotel = el('article', { class: 'tr-hotel', 'aria-label': '호텔 예약', 'aria-hidden': 'true' },
    el('span', { class: 'tr-kicker', text: '02 / STAY' }),
    el('strong', { class: 'tr-title', text: '호텔 예약' }),
    fields(rows.filter(row => hotelField.test(String(row.label).trim()))),
    block.footer ? el('p', { class: 'tr-footer', text: text(block.footer) }) : null);
  const boarding = el('div', { class: 'tr-flight' },
    el('div', { class: 'tr-flight-text' },
      el('span', { class: 'tr-kicker', text: '01 / RETURN FLIGHT' }),
      el('strong', { class: 'tr-title', text: text(block.title || '귀국 항공권') }),
      fields(rows.filter(row => !hotelField.test(String(row.label).trim())))),
    el('span', { class: 'tr-stub', 'aria-hidden': 'true' }, el('i')));
  const deck = el('div', { class: 'tr-deck' }, hotel, boarding);
  const action = el('button', { class: 'tr-action', type: 'button', 'aria-expanded': 'false', text: '항공권을 옆으로 밀기 →' });
  const box = el('section', { class: 'b-travel-reveal', 'aria-label': '여행 예약 카드' }, deck, action);
  let revealed = false;
  let start = null;
  const update = (open) => {
    revealed = open;
    deck.classList.toggle('is-open', open);
    hotel.setAttribute('aria-hidden', String(!open));
    boarding.setAttribute('aria-hidden', String(open));
    action.setAttribute('aria-expanded', String(open));
    action.textContent = open ? '← 항공권 다시 보기' : '항공권을 옆으로 밀기 →';
  };
  action.addEventListener('click', event => { event.stopPropagation(); update(!revealed); });
  deck.addEventListener('click', event => { event.stopPropagation(); });
  boarding.addEventListener('pointerdown', event => {
    if (revealed || !event.isPrimary || event.button !== 0) return;
    start = { id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false };
    boarding.setPointerCapture(event.pointerId);
  });
  boarding.addEventListener('pointermove', event => {
    if (!start || event.pointerId !== start.id) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (!start.horizontal && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy)) {
      start.horizontal = true;
      deck.classList.add('is-dragging');
    }
    if (start.horizontal) boarding.style.setProperty('--tr-x', Math.min(Math.max(dx, 0), deck.clientWidth) + 'px');
  });
  function release(event) {
    if (!start || event.pointerId !== start.id) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    const open = event.type === 'pointerup' && ((start.horizontal && dx >= Math.min(52, deck.clientWidth * .19))
      || (!start.horizontal && Math.abs(dx) < 7 && Math.abs(dy) < 7));
    start = null;
    deck.classList.remove('is-dragging');
    boarding.style.removeProperty('--tr-x');
    if (open) update(true);
  }
  boarding.addEventListener('pointerup', release);
  boarding.addEventListener('pointercancel', release);
  boarding.addEventListener('lostpointercapture', release);
  ctx.append(box);
}

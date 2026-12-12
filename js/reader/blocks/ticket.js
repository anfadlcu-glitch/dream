import { el } from '../dom.js';
import { ticketColors, ticketInk, ticketLanes } from '../../engine/ticket.js';

const pair = (row, text) => [
  el('dt', { text: text(row.label ?? '') }),
  el('dd', { text: text(row.value ?? '') }),
];

export function ticketNode(block, text = String, enter = false) {
  const { left, right } = ticketColors(block.ticketColors);
  const rows = (Array.isArray(block.rows) ? block.rows : []).filter(row => row?.label || row?.value);
  const { main, stub } = ticketLanes(rows);
  return el('section', { class: `b-receipt rc-ticket ticket-archive${enter ? ' enter' : ''}`, 'aria-label': '티켓',
    vars: { '--ticket-left': left, '--ticket-right': right, '--ticket-ink-left': ticketInk(left), '--ticket-ink-right': ticketInk(right) } },
    el('span', { class: 'ticket-stock', 'aria-hidden': 'true', 'data-p3-skip': 'true' }),
    el('div', { class: 'ticket-main' },
      el('span', { class: 'ticket-rubric', 'aria-hidden': 'true', text: 'ADMISSION / PRINTED PASS' }),
      el('strong', { class: 'ticket-title', text: text(block.title || '티켓') }),
      main.length ? el('dl', { class: 'ticket-fields' }, ...main.flatMap(row => pair(row, text))) : null,
      block.footer ? el('p', { class: 'ticket-footer', text: text(block.footer) }) : null),
    el('div', { class: 'ticket-stub' },
      el('span', { class: 'ticket-rubric ticket-stub-label', 'aria-hidden': 'true', text: '확인표' }),
      el('span', { class: 'ticket-mark', 'aria-hidden': 'true' }, el('i'), el('i'), el('i')),
      stub.length ? el('dl', { class: 'ticket-stub-fields' }, ...stub.flatMap(row => pair(row, text))) : null,
      el('span', { class: 'ticket-punches', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'))),
    el('span', { class: 'ticket-seam-punches', 'aria-hidden': 'true', 'data-p3-skip': 'true' }));
}

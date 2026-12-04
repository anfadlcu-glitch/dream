/**
 * 영수증·티켓
 * { type: 'receipt', style: 'receipt'|'ticket', title, rows: [{ label, value }], footer? }
 */
import { el } from '../dom.js';
import { RECEIPT_STYLES } from '../../engine/story.js';

export function drawReceipt(block, ctx) {
  const style = RECEIPT_STYLES.includes(block.style) ? block.style : 'receipt';
  const rows = (Array.isArray(block.rows) ? block.rows : []).filter((r) => r?.label || r?.value);
  ctx.append(el('section', { class: `b-receipt rc-${style}${ctx.instant ? '' : ' enter'}`, 'aria-label': style === 'ticket' ? '티켓' : '영수증' },
    el('strong', { class: 'rc-title', text: ctx.text(block.title || (style === 'ticket' ? 'TICKET' : '영수증')) }),
    el('dl', { class: 'rc-rows' }, rows.flatMap((r) => [el('dt', { text: ctx.text(r.label ?? '') }), el('dd', { text: ctx.text(r.value ?? '') })])),
    block.footer ? el('p', { class: 'rc-footer', text: ctx.text(block.footer) }) : null,
  ));
}

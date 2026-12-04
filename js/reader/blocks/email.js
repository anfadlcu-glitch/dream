/**
 * 메일 화면
 * { type: 'email', from, to?, subject, time?, text, attach? }
 */
import { el } from '../dom.js';

export function drawEmail(block, ctx) {
  ctx.append(el('article', { class: `b-email${ctx.instant ? '' : ' enter'}`, 'aria-label': '메일' },
    el('header', { class: 'em-head' },
      el('strong', { class: 'em-subject', text: ctx.text(block.subject || '(제목 없음)') }),
      el('div', { class: 'em-meta' },
        el('span', { class: 'em-from', text: `보낸 사람  ${ctx.text(block.from || '알 수 없음')}` }),
        block.time ? el('span', { class: 'em-time', text: ctx.text(block.time) }) : null,
      ),
      block.to ? el('span', { class: 'em-to', text: `받는 사람  ${ctx.text(block.to)}` }) : null,
    ),
    el('p', { class: 'em-body', text: ctx.text(block.text ?? '') }),
    block.attach ? el('span', { class: 'em-attach', text: `📎 ${ctx.text(block.attach)}` }) : null,
  ));
}

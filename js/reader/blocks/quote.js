/**
 * 인용구: 장 시작의 짧은 글귀, 비석·벽의 낙서, 예언 등
 * { type: 'quote', text, source? }
 */
import { el } from '../dom.js';

export function drawQuote(block, ctx) {
  ctx.append(el('blockquote', { class: `b-quote${ctx.instant ? '' : ' enter'}` },
    el('p', { class: 'qt-text', text: ctx.text(block.text ?? '') }),
    block.source ? el('cite', { class: 'qt-source', text: `— ${ctx.text(block.source)}` }) : null,
  ));
}

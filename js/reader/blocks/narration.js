// 지문: 그냥 문단 하나
import { el } from '../dom.js';

export function drawNarration(block, ctx) {
  ctx.append(el('p', { class: 'b-narration', text: ctx.text(block.text) }));
}

// 지문: 그냥 문단 하나 (글 꾸미기: 굵게·기울임·크기·정렬·색)
import { el, formatClass } from '../dom.js';

export function drawNarration(block, ctx) {
  ctx.append(el('p', { class: `b-narration ${formatClass(block.format)}`.trim(), text: ctx.text(block.text) }));
}

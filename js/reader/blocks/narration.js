// 지문: 그냥 문단 하나 (글 꾸미기: 굵게·기울임·크기·정렬·색·글자 움직임)
import { el, formatClass, writeText } from '../dom.js';

export async function drawNarration(block, ctx) {
  const p = el('p', { class: `b-narration ${formatClass(block.format)}`.trim() });
  ctx.append(p);
  await writeText(p, (ctx.markedText ?? ctx.text)(block.text), block.format, ctx);
}

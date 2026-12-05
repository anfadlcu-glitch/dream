// 지문: 그냥 문단 하나 (글 꾸미기: 굵게·기울임·크기·정렬·색·글자 움직임)
// spoiler: true → 흐린 가림막으로 덮여 있고, 독자가 눌러야 보임 ([스포] 문법)
import { el, formatClass, writeText, setMarkedText } from '../dom.js';

export async function drawNarration(block, ctx) {
  const p = el('p', { class: `b-narration ${formatClass(block.format)}`.trim() });
  if (!block.spoiler) {
    ctx.append(p);
    await writeText(p, (ctx.markedText ?? ctx.text)(block.text), block.format, ctx);
    return;
  }
  setMarkedText(p, (ctx.markedText ?? ctx.text)(block.text));
  p.setAttribute('aria-hidden', 'true');
  const cover = el('button', { class: 'spoiler-cover', type: 'button', text: '스포일러 · 눌러서 보기' });
  const box = el('div', { class: 'b-spoiler' }, p, cover);
  cover.addEventListener('click', () => {
    box.classList.add('revealed');
    p.removeAttribute('aria-hidden');
    cover.remove();
  });
  ctx.append(box);
}

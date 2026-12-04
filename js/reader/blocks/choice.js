// 선택지: 버튼 목록. 조건(if)이 안 맞는 선택지는 아예 보이지 않음
import { el } from '../dom.js';
import { visibleOptions } from '../../engine/player.js';

/** @returns {number} 보이는 선택지 수 (0이면 막다른 길) */
export function drawChoice(block, ctx) {
  const wrap = el('div', { class: 'b-choice', role: 'group', 'aria-label': '선택지' });
  if (block.prompt) wrap.append(el('p', { class: 'c-prompt', text: ctx.text(block.prompt) }));

  // 불러오기로 다시 그릴 때: 고른 선택지만 표시
  if (ctx.chosen !== undefined) {
    const option = block.options?.[ctx.chosen];
    wrap.append(el('button', { class: 'c-option chosen', type: 'button', disabled: true, text: ctx.text(option?.text ?? '') }));
    ctx.append(wrap);
    return 1;
  }

  const options = visibleOptions(block, ctx.vars);
  for (const { option, index } of options) {
    const button = el('button', { class: 'c-option', type: 'button', text: ctx.text(option.text) });
    button.addEventListener('click', () => {
      for (const b of wrap.querySelectorAll('button')) {
        b.disabled = true;
        if (b !== button) b.classList.add('not-chosen');
      }
      button.classList.add('chosen');
      ctx.onChoose(index);
    });
    wrap.append(button);
  }
  ctx.append(wrap);
  wrap.querySelector('button')?.focus({ preventScroll: true });
  return options.length;
}

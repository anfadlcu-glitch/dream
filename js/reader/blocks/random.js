/**
 * 운명 뽑기: 뒤집힌 카드를 뽑으면 무게(weight)에 따라 결과가 정해져요
 * { type: 'random', prompt?, options: [{ text: '대길', weight: 1, effects, goto, if? }] }
 * 엔진에서는 선택지처럼 다뤄서 세이브·검사가 그대로 돼요 (검사기는 모든 결과를 따라가 봄)
 */
import { el } from '../dom.js';
import { drawRandom, visibleOptions } from '../../engine/player.js';

export function drawRandomBlock(block, ctx) {
  const box = el('section', { class: 'b-random', 'aria-label': '운명 뽑기' },
    el('p', { class: 'rd-prompt', text: block.prompt ? ctx.text(block.prompt) : '운명의 카드를 뽑아 보세요' }),
  );
  const result = (index) => el('div', { class: `rd-card flipped${ctx.instant ? '' : ' enter'}` },
    el('span', { class: 'rd-face', text: ctx.text(block.options?.[index]?.text ?? '?') }));

  if (ctx.chosen !== undefined) {
    box.append(result(ctx.chosen));
    ctx.append(box);
    return 1;
  }
  const count = visibleOptions(block, ctx.vars).length;
  if (!count) {
    ctx.append(box);
    return 0;
  }
  const cards = el('div', { class: 'rd-cards' });
  for (let i = 0; i < Math.min(3, Math.max(count, 2)); i++) {
    const card = el('button', { class: 'rd-card', type: 'button', 'aria-label': `${i + 1}번 카드 뽑기` }, el('span', { class: 'rd-back', 'aria-hidden': 'true', text: '✦' }));
    card.addEventListener('click', () => {
      for (const c of cards.querySelectorAll('button')) {
        c.disabled = true;
        if (c !== card) c.classList.add('not-chosen');
      }
      const index = drawRandom(block, ctx.vars);
      card.replaceChildren(el('span', { class: 'rd-face', text: ctx.text(block.options[index]?.text ?? '') }));
      card.classList.add('flipped');
      const go = () => ctx.onChoose(index);
      if (ctx.reduceMotion) go();
      else setTimeout(go, 700);
    });
    cards.append(card);
  }
  box.append(cards);
  ctx.append(box);
  cards.querySelector('button')?.focus({ preventScroll: true });
  return count;
}

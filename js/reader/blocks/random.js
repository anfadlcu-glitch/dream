/**
 * 운명 뽑기: 뒤집힌 카드를 뽑으면 무게(weight)에 따라 결과가 정해져요
 * { type: 'random', prompt?, options: [{ text: '대길', weight: 1, effects, goto, if? }] }
 * 엔진에서는 선택지처럼 다뤄서 세이브·검사가 그대로 돼요 (검사기는 모든 결과를 따라가 봄)
 */
import { el } from '../dom.js';
import { drawRandom, visibleOptions } from '../../engine/player.js?v=meteor1';
import { paper3dOk, frameOf, clipOf, play3d, afterFonts, hold3d, release3d } from '../gl/paper3d.js?v=p3i';
import { fateCards } from '../gl/props3d-c.js?v=fate1';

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
  // 3D 카드 (못 쓰면 원래 CSS 카드). DOM 단추는 투명하게 남아 누르기·읽어 주기를 그대로 맡아요
  const glState = { intro: performance.now(), pick: -1, at: 0, face: null };
  let gl = null;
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
      if (gl) {
        glState.pick = [...cards.children].indexOf(card);
        glState.face = ctx.text(block.options[index]?.text ?? '');
        glState.at = performance.now();
      }
      const go = () => { gl?.remove(); ctx.onChoose(index); };
      if (ctx.reduceMotion) go();
      else setTimeout(go, gl ? 950 : 700);
    });
    cards.append(card);
  }
  box.append(cards);
  ctx.append(box);
  if (paper3dOk(ctx) && hold3d(box)) {
    afterFonts(() => {
      glState.intro = performance.now();
      gl = play3d(fateCards({ cards: [...cards.children], state: glState }), frameOf(cards, { l: 40, r: 40, t: 70, b: 40 }, clipOf(ctx)), () => release3d(box));
      if (!gl) release3d(box);
    }, box);
  }
  cards.querySelector('button')?.focus({ preventScroll: true });
  return count;
}

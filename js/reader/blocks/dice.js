/**
 * 주사위 판정: 정한 확률로 성공/실패가 갈려요 (TRPG·판타지)
 * { type: 'dice', prompt?, chance: 60, success: { text?, effects, goto }, fail: { text?, effects, goto } }
 * 엔진에서는 0번 = 성공, 1번 = 실패
 */
import { el } from '../dom.js';
import { rollDice } from '../../engine/player.js';

const FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

export function drawDice(block, ctx) {
  const chance = block.chance ?? 50;
  const box = el('section', { class: 'b-dice', 'aria-label': '주사위 판정' },
    block.prompt ? el('p', { class: 'dz-prompt', text: ctx.text(block.prompt) }) : null,
    el('small', { class: 'dz-chance', text: `성공 확률 ${chance}%` }),
  );
  const face = el('span', { class: 'die', 'aria-hidden': 'true', text: '🎲' });
  const result = el('p', { class: 'dz-result', role: 'status' });
  const show = (index) => {
    const branch = index === 0 ? block.success : block.fail;
    result.className = `dz-result ${index === 0 ? 'ok' : 'no'}`;
    result.textContent = branch?.text ? ctx.text(branch.text) : index === 0 ? '성공!' : '실패…';
  };

  if (ctx.chosen !== undefined) {
    show(ctx.chosen);
    box.append(result);
    ctx.append(box);
    return 1;
  }

  const roll = el('button', { class: 'btn primary', type: 'button', text: '🎲 주사위 굴리기' });
  roll.addEventListener('click', () => {
    roll.disabled = true;
    const index = rollDice(block);
    const finish = () => {
      face.textContent = index === 0 ? '⚅' : '⚀';
      face.classList.remove('rolling');
      show(index);
      ctx.onChoose(index);
    };
    if (ctx.reduceMotion) return finish();
    face.classList.add('rolling');
    let n = 0;
    const spin = setInterval(() => {
      face.textContent = FACES[n++ % 6];
      if (n >= 10) {
        clearInterval(spin);
        finish();
      }
    }, 80);
  });
  box.append(el('div', { class: 'dz-row' }, face, roll), result);
  ctx.append(box);
  roll.focus({ preventScroll: true });
  return 1;
}

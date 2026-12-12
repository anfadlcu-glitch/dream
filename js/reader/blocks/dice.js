/**
 * 주사위 판정: 정한 확률로 성공/실패가 갈려요 (TRPG·판타지)
 * { type: 'dice', prompt?, chance: 60, success: { text?, effects, goto }, fail: { text?, effects, goto } }
 * 엔진에서는 0번 = 성공, 1번 = 실패
 * 3D가 되면: 상아색 주사위가 놓여 있다가, 굴리면 던져져 튀고 구르다 멈춰요 (성공 6 · 실패 1). 안 되면 예전 글자 주사위.
 */
import { el } from '../dom.js';
import { rollDice } from '../../engine/player.js?v=meteor1';
import { paper3dOk, frameOf, clipOf, play3d } from '../gl/paper3d.js?v=p3i';
import { diceRoll, bakeDie } from '../gl/props3d.js?v=p3i';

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
    if (face.classList.contains('dz-3d') && paper3dOk(ctx)) {
      const target = index === 0 ? 6 : 1;
      const yaw = (Math.random() - 0.5) * 0.9;
      const T = 1.25;
      face.classList.add('p3');
      const land = () => { bakeDie(face, target, 'final', yaw); face.classList.remove('p3'); };
      const handle = play3d(diceRoll({ el: face, face: target, state: { at: performance.now() }, T, yaw }), frameOf(face, { l: 260, r: 60, t: 160, b: 60 }, clipOf(ctx)), land);
      if (handle) {
        setTimeout(() => { land(); finish(); handle.remove(); }, T * 1000 + 60);
        return;
      }
      face.classList.remove('p3');
    }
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
  // 3D: 굴리기 전에도 진짜 주사위가 비스듬히 놓여 있어요 (구운 그림)
  if (paper3dOk(ctx)) {
    face.classList.add('dz-3d');
    if (!bakeDie(face, 1, 'idle')) face.classList.remove('dz-3d');
  }
  roll.focus({ preventScroll: true });
  return 1;
}

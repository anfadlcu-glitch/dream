/**
 * 연타(QTE): 정한 시간 안에 버튼을 정한 횟수만큼 누르면 성공
 * { type: 'qte', prompt?, taps: 10, time: 5, success: { text?, effects, goto }, fail: { text?, effects, goto } }
 * 첫 번째로 누르는 순간부터 시간이 흘러요.
 * 독자가 '시간 제한 끄기'나 '연출 효과 끄기'를 켜면 시간 제한 없이 횟수만 채우면 돼요.
 * 엔진에서는 0번 = 성공, 1번 = 실패
 */
import { el } from '../dom.js';

export function drawQte(block, ctx) {
  const taps = block.taps ?? 10;
  const seconds = block.time ?? 5;
  const box = el('section', { class: 'b-qte', 'aria-label': '연타' },
    el('p', { class: 'q-prompt', text: block.prompt ? ctx.text(block.prompt) : '빨리!' }),
  );
  const result = el('p', { class: 'q-result', role: 'status' });
  const show = (index) => {
    const branch = index === 0 ? block.success : block.fail;
    result.className = `q-result ${index === 0 ? 'ok' : 'no'}`;
    result.textContent = branch?.text ? ctx.text(branch.text) : index === 0 ? '해냈다!' : '늦었다…';
  };
  if (ctx.chosen !== undefined) {
    show(ctx.chosen);
    box.append(result);
    ctx.append(box);
    return 1;
  }

  const fill = el('span', { class: 'q-fill' });
  const count = el('small', { class: 'q-count', text: ctx.noTimer ? `${taps}번 누르기 (시간 제한 꺼짐)` : `${seconds}초 안에 ${taps}번!` });
  const button = el('button', { class: 'q-btn', type: 'button', text: '👆 눌러서 시작' });
  const timeBar = el('span', { class: 'q-time', vars: { '--ms': `${seconds * 1000}ms` }, hidden: true });
  let n = 0;
  let timer = null;
  let over = false;
  const end = (index) => {
    if (over) return;
    over = true;
    clearTimeout(timer);
    button.disabled = true;
    timeBar.classList.add('done');
    show(index);
    ctx.onChoose(index);
  };
  button.addEventListener('click', () => {
    if (over) return;
    if (n === 0 && !ctx.noTimer) {
      timeBar.hidden = false;
      timer = setTimeout(() => { if (box.isConnected) end(1); }, seconds * 1000);
    }
    n += 1;
    button.classList.add('counting');
    fill.style.setProperty('--ratio', String(Math.min(1, n / taps)));
    button.textContent = n >= taps ? '✓' : `${taps - n}`;
    button.classList.remove('hit');
    void button.offsetWidth;
    button.classList.add('hit');
    if (n >= taps) end(0);
  });
  box.append(timeBar, el('span', { class: 'q-bar', 'aria-hidden': 'true' }, fill), count, button, result);
  ctx.append(box);
  button.focus({ preventScroll: true });
  return 1;
}

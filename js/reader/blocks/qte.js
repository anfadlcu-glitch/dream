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
  const button = el('button', { class: 'q-btn', type: 'button', text: ctx.matchClock ? '눌러서 시작' : '👆 눌러서 시작' });
  const timeBar = el('span', { class: 'q-time', vars: { '--ms': `${seconds * 1000}ms` }, hidden: true });
  const saved = ctx.matchClock && !ctx.noTimer ? ctx.timer() : null;
  let n = saved ? Math.min(taps - 1, Math.max(0, Number(saved.taps) || 0)) : 0;
  let at = Number(saved?.at) || null;
  let timer = null;
  let tick = null;
  let over = false;
  const left = () => Math.max(0, Math.min(seconds * 1000, (at ?? Date.now()) + seconds * 1000 - Date.now()));
  const stop = () => { clearTimeout(timer); clearInterval(tick); };
  const untrack = ctx.onDispose?.(stop);
  const end = (index) => {
    if (over) return;
    over = true;
    stop();
    untrack?.();
    button.disabled = true;
    timeBar.classList.add('done');
    show(index);
    ctx.onChoose(index, { matchClockMs: ctx.matchClock && !ctx.noTimer ? (index === 1 ? 0 : left()) : undefined });
  };
  const drawTaps = () => {
    button.classList.add('counting');
    fill.style.setProperty('--ratio', String(Math.min(1, n / taps)));
    button.textContent = n >= taps ? '✓' : `${taps - n}`;
  };
  const run = () => {
    if (at === null) at = Date.now();
    timeBar.style.setProperty('--ms', `${left()}ms`);
    timeBar.hidden = false;
    if (ctx.matchClock) {
      ctx.matchClock(left());
      tick = setInterval(() => { if (box.isConnected) ctx.matchClock(left()); else stop(); }, 100);
    }
    timer = setTimeout(() => { if (box.isConnected) end(1); }, left());
  };
  button.addEventListener('click', () => {
    if (over) return;
    if (at !== null && !ctx.noTimer && left() === 0) return end(1);
    if (at === null && !ctx.noTimer) run();
    n += 1;
    if (ctx.matchClock && !ctx.noTimer) ctx.setTimer({ at, taps: n });
    drawTaps();
    button.classList.remove('hit');
    void button.offsetWidth;
    button.classList.add('hit');
    if (n >= taps) end(0);
  });
  box.append(timeBar, el('span', { class: 'q-bar', 'aria-hidden': 'true' }, fill), count, button, result);
  ctx.append(box);
  if (saved && at !== null) { drawTaps(); run(); }
  button.focus({ preventScroll: true });
  return 1;
}

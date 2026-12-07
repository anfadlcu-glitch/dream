// [젖은 시야]: 눈물로 화면 가장자리가 뿌옇게 번지고, 독자가 탭할 때마다 눈을 깜빡여 조금씩 걷혀요.
import { el } from '../dom.js';

const BLINK_MS = 260;
const BLUR_MAX = 9;

export function drawTeary(block, ctx) {
  const blinks = Math.max(1, Math.min(5, Number(block.blinks) || 2));
  const para = el('p', { class: 'ty-text', text: ctx.text(block.text ?? '') });
  const box = el('section', { class: 'b-teary' }, para);

  if (ctx.instant || ctx.chosen !== undefined) {
    box.classList.add('clear');
    ctx.append(box);
    return 1;
  }

  const still = Boolean(ctx.reduceMotion || ctx.readAll || ctx.skipping?.() ||
    globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const blink = el('button', { class: 'btn ty-blink', type: 'button', text: still ? '계속' : '눈 깜빡이기' });
  const status = el('p', { class: 'ty-hint', 'aria-live': 'polite' });
  box.append(blink, status);
  box.addEventListener('click', (event) => event.stopPropagation());

  let left = blinks;
  let ended = false;
  let veil = null;
  let timer = 0;
  const cleanup = () => {
    clearTimeout(timer);
    veil?.remove();
    veil = null;
  };
  const stop = ctx.onDispose?.(cleanup);
  const done = () => {
    if (ended) return;
    ended = true;
    blink.disabled = true;
    box.classList.add('clear');
    status.textContent = '시야가 조금 맑아졌다.';
    veil?.classList.add('fade');
    timer = setTimeout(() => {
      cleanup();
      stop?.();
      if (box.isConnected) ctx.onChoose(0);
    }, still ? 0 : 900);
  };
  const show = () => {
    veil?.style.setProperty('--ty-blur', `${(BLUR_MAX * left / blinks).toFixed(1)}px`);
    veil?.style.setProperty('--ty-wet', (0.25 + 0.75 * left / blinks).toFixed(2));
    status.textContent = `화면을 탭해 눈을 깜빡여요 (${left}번)`;
  };
  const doBlink = () => {
    if (ended) return;
    if (still) return done();
    if (veil?.classList.contains('blinking')) return;
    left -= 1;
    veil?.classList.add('blinking');
    timer = setTimeout(() => {
      veil?.classList.remove('blinking');
      if (left <= 0) done();
      else show();
    }, BLINK_MS);
  };

  if (!still) {
    veil = el('div', { class: 'ty-veil', 'aria-hidden': 'true' },
      el('div', { class: 'ty-shine' }),
      el('div', { class: 'ty-lid ty-lid-top' }),
      el('div', { class: 'ty-lid ty-lid-bottom' }));
    veil.addEventListener('click', (event) => { event.stopPropagation(); doBlink(); });
    document.body.append(veil);
    show();
    ctx.thrillerSound?.('sniffle');
  } else {
    status.textContent = '';
  }
  blink.addEventListener('click', doBlink);
  ctx.append(box);
  return 1;
}

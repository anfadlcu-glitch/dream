// [젖은 시야]: 눈물로 화면 가장자리가 뿌옇게 번지고, 독자가 탭할 때마다 눈을 깜빡여 조금씩 걷혀요.
import { el } from '../dom.js';
import { playGl } from '../gl/runtime.js?v=gl12';
import { paper3dOk, clipOf } from '../gl/paper3d.js?v=p3i';
import { snapPage } from '../gl/fx.js?v=meteor1';
import { tearFilm } from '../gl/props3d-b.js?v=six3';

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
  // 3D 눈물막: 본문을 떠서 가장자리부터 흐리고 휘게 (못 쓰면 원래 CSS 덮개)
  const glState = { wet: 1, blinkAt: 0, clearAt: 0 };
  let gl = null, glWait = 0;
  const cleanup = () => {
    clearTimeout(timer);
    clearTimeout(glWait);
    gl?.remove();
    gl = null;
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
    glState.clearAt = performance.now();
    timer = setTimeout(() => {
      cleanup();
      stop?.();
      if (box.isConnected) ctx.onChoose(0);
    }, still ? 0 : 900);
  };
  const show = () => {
    veil?.style.setProperty('--ty-blur', `${(BLUR_MAX * left / blinks).toFixed(1)}px`);
    veil?.style.setProperty('--ty-wet', (0.25 + 0.75 * left / blinks).toFixed(2));
    glState.wet = 0.2 + 0.8 * left / blinks;
    status.textContent = `화면을 탭해 눈을 깜빡여요 (${left}번)`;
  };
  const doBlink = () => {
    if (ended) return;
    if (still) return done();
    if (veil?.classList.contains('blinking')) return;
    left -= 1;
    veil?.classList.add('blinking');
    glState.blinkAt = performance.now();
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
  // 화면이 새 글로 다 내려간 다음 본문을 떠요 (그동안은 원래 덮개)
  if (veil && paper3dOk(ctx)) glWait = setTimeout(() => {
    if (ended || !veil || !box.isConnected || !paper3dOk(ctx)) return;
    const snap = snapPage(ctx.stage, clipOf(ctx));
    gl = snap ? playGl(tearFilm(snap, glState), Infinity, snap.box) : null;
    if (gl) veil.classList.add('ty-gl');
  }, 450);
  return 1;
}

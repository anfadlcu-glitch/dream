import { el } from '../dom.js';
import { paper3dOk, paintDom, frameOf, clipOf, play3d, landSheets, afterFonts, hold3d, release3d } from '../gl/paper3d.js?v=fxs2';

const INK_MS = 360;

export function drawMvpnote(block, ctx) {
  const options = Array.isArray(block.options) ? block.options : [];
  const stats = Array.isArray(block.stats) ? block.stats.join('\n') : block.stats;
  const title = ctx.text(block.title || '경기 기록지');
  const writing = el('strong', { class: 'mvp-written' });
  const line = el('div', { class: 'mvp-line', 'aria-live': 'polite' },
    el('span', { class: 'mvp-line-label', text: 'MVP' }),
    writing);
  const choices = el('div', { class: 'mvp-choices', role: 'group', 'aria-label': 'MVP 선택' });
  const card = el('section', { class: 'b-mvpnote', 'aria-label': title },
    el('header', { class: 'mvp-header' },
      el('span', { class: 'mvp-kicker', 'aria-hidden': 'true', text: 'COURT / MATCH RECORD' }),
      el('h3', { text: title })),
    stats ? el('p', { class: 'mvp-stats', text: ctx.text(stats) }) : null,
    line,
    ctx.instant ? null : choices);
  card.addEventListener('click', (event) => event.stopPropagation());

  if (ctx.instant) {
    writing.textContent = ctx.text(options[ctx.chosen]?.text ?? '');
    ctx.append(card);
    return 1;
  }

  let chosen = false;
  for (const [index, option] of options.entries()) {
    const name = ctx.text(option?.text ?? '');
    const button = el('button', { class: 'mvp-option', type: 'button', text: name });
    button.addEventListener('click', () => {
      if (chosen) return;
      chosen = true;
      const still = ctx.reduceMotion || ctx.readAll || ctx.skipping?.()
        || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      for (const control of choices.querySelectorAll('button')) control.disabled = true;
      button.classList.add('mvp-picked');
      writing.textContent = name;
      if (!still) writing.classList.add('mvp-inking');
      const finish = () => {
        choices.remove();
        ctx.onChoose(index);
      };
      if (still) return finish();
      const timer = setTimeout(() => {
        unsubscribe?.();
        if (card.isConnected) finish();
      }, INK_MS);
      const unsubscribe = ctx.onDispose?.(() => clearTimeout(timer));
    });
    choices.append(button);
  }
  if (block.prompt) choices.prepend(el('p', { class: 'mvp-prompt', text: ctx.text(block.prompt) }));
  ctx.append(card);
  // 진짜 종이처럼: 경기 기록지가 책상 위에 살짝 떨어져 내려앉아요 (단추는 내려앉는 동안에도 눌려요)
  if (paper3dOk(ctx) && hold3d(card)) afterFonts(() => {
    if (!card.isConnected || chosen || !paper3dOk(ctx)) return release3d(card);
    let handle = null;
    const timer = setTimeout(() => { card.classList.add('p3-done'); setTimeout(() => handle?.remove(), 240); }, 1250);
    ctx.onDispose?.(() => clearTimeout(timer));
    const front = paintDom(card);
    card.classList.add('p3');
    handle = play3d(landSheets({ items: [{ el: card, front, kind: 'sheet', shadow: '--color-paper-letter-shadow', blur: 14 }] }), frameOf(card, { l: 40, r: 40, t: 50, b: 60 }, clipOf(ctx)), () => {
      handle = null; clearTimeout(timer); card.classList.remove('p3', 'p3-done');
    });
    if (!handle) { clearTimeout(timer); card.classList.remove('p3'); }
  }, card);
  return options.length;
}

/**
 * 화면 연출: 흔들림 / 번쩍임(하양·빨강) / 암전 / 큰 글씨 / 진동
 * 독자가 '연출 효과 끄기'를 켜면: 큰 글씨만 조용히 보여 주고 나머지는 전부 건너뜀
 * 불러오기로 다시 그릴 때도 큰 글씨만 보여 줌
 */
import { el } from '../dom.js';

export async function drawEffect(block, ctx) {
  const quiet = ctx.instant || ctx.reduceMotion;

  if (block.effect === 'bigtext') {
    ctx.append(el('p', { class: `b-bigtext${quiet ? '' : ' enter'}`, text: ctx.text(block.text ?? '') }));
    return;
  }
  if (quiet) return;

  if (block.effect === 'vibrate') {
    try { navigator.vibrate?.([120, 60, 120]); } catch { /* 진동이 없는 기기 */ }
    return;
  }
  if (block.effect === 'shake') {
    ctx.stage.classList.remove('fx-shake');
    void ctx.stage.offsetWidth; // 연달아 써도 다시 흔들리게
    ctx.stage.classList.add('fx-shake');
    await ctx.wait(500);
    ctx.stage.classList.remove('fx-shake');
    return;
  }
  const kinds = { flash: ['fx-flash', 450], 'flash-red': ['fx-flash red', 450], blackout: ['fx-blackout', 1400] };
  const [cls, ms] = kinds[block.effect] ?? [];
  if (!cls) return;
  const layer = el('div', { class: `fx-layer ${cls}`, 'aria-hidden': 'true' });
  document.body.append(layer);
  await ctx.wait(ms);
  layer.remove();
}

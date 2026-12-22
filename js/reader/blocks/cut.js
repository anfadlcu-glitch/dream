// 화면 전환은 진행을 막지 않고, 본문 화면 위의 짧은 시각효과만 관리합니다.
import { el } from '../dom.js';
import { applyPaint } from '../block-paint.js?v=ppr1';
import { cutCardParts, cutCardRecord } from './cinema-cuts.js?v=ppr1';

import { CUT_PRESETS } from '../../engine/cut-presets.js?v=da3';
import { playGl } from '../gl/runtime.js?v=fxs2';
import { GL_CUTS, GL_MS, GL_CUT_SNAP, snapPage } from '../gl/fx.js?v=fxs2';

const DURATION = Object.freeze(Object.fromEntries(CUT_PRESETS.map(({ id, duration }) => [id, duration])));
const active = new WeakMap();

export function clearCuts(stage) {
  const cut = active.get(stage);
  if (!cut) return;
  active.delete(stage);
  clearTimeout(cut.timer);
  cut.layer?.remove();
  cut.node?.classList.remove('cut-focus-line');
}

function track(stage, cut, ms) {
  active.set(stage, cut);
  cut.timer = setTimeout(() => {
    if (active.get(stage) === cut) clearCuts(stage);
  }, ms);
}

export function applyCutFocus(stage, node) {
  const armed = active.get(stage);
  if (!armed?.pendingFocus || !node?.classList) return;
  clearCuts(stage);
  node.classList.add('cut-focus-line');
  track(stage, { node }, DURATION.focus);
}

function layerFor(style, ctx) {
  const panels = style === 'door'
    ? [el('i', { class: 'cut-door-left' }), el('i', { class: 'cut-door-right' })]
    : style === 'eyelids' ? [el('i', { class: 'cut-eyelid-top' }), el('i', { class: 'cut-eyelid-bottom' })] : [];
  const scroller = ctx.cutScroller ?? (ctx.insideScroller ? ctx.stage.parentElement : null);
  const layer = el('div', { class: `scene-cut cut-${style}${scroller ? ' cut-preview' : ''}`, 'aria-hidden': 'true' }, panels);
  if (scroller) {
    layer.style.setProperty('--cut-scroll-top', `${scroller.scrollTop}px`);
    layer.style.setProperty('--cut-viewport-height', `${scroller.clientHeight}px`);
  }
  return layer;
}

export function drawCut(block, ctx) {
  const { style } = block;
  if (typeof DURATION[style] !== 'number') return;
  if (style === 'title') {
    ctx.append(cutCardRecord(block, ctx));
    if (ctx.instant || ctx.reduceMotion || ctx.skipping?.()) return;
    clearCuts(ctx.stage);
    const card = applyPaint(layerFor(style, ctx), 'cut', block.paint);
    card.append(...cutCardParts(block, ctx).filter(Boolean));
    ctx.stage.append(card);
    track(ctx.stage, { layer: card }, block.paint?.ms ?? DURATION[style]);
    ctx.playOnce?.();
    return;
  }
  const isDate = style === 'date';
  const text = isDate ? ctx.text(block.text || '') : '';
  if (isDate && text) {
    // 저장 기록이나 모션 감소에서도 날짜 정보 자체는 남겨요.
    ctx.append(el('p', { class: 'cut-date-record', text }));
  }
  if (ctx.instant || ctx.reduceMotion || ctx.skipping?.()) return;
  clearCuts(ctx.stage);
  if (style === 'focus') {
    track(ctx.stage, { pendingFocus: true }, DURATION.focus);
    ctx.playOnce?.();
    return;
  }

  const scroller = ctx.cutScroller ?? (ctx.insideScroller ? ctx.stage.parentElement : null);
  const glMs = GL_MS[style] ?? DURATION[style];
  // 시야·잔상: 지금 보이는 본문을 그림으로 떠서 그려요 (못 뜨면 아래 CSS)
  const snap = !text && GL_CUT_SNAP[style] ? snapPage(ctx.stage, scroller) : null;
  const gl = !text && GL_CUTS[style] ? playGl(GL_CUTS[style](), glMs, scroller)
    : snap ? playGl(GL_CUT_SNAP[style](snap), glMs, snap.box) : null;
  if (gl) {
    track(ctx.stage, { layer: gl }, glMs);
    ctx.playOnce?.();
    return;
  }
  const layer = layerFor(style, ctx);
  if (text) layer.append(el('p', { class: 'cut-date-label', text }));
  ctx.stage.append(layer);
  track(ctx.stage, { layer }, DURATION[style]);
  ctx.playOnce?.();
}

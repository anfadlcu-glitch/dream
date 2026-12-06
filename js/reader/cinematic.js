// Visual accents never capture taps or block progress. One active accent per reader.
import { el } from './dom.js';

const active = new WeakMap();

export function clearCinematic(stage) {
  const current = active.get(stage);
  if (!current) return;
  active.delete(stage);
  clearTimeout(current.timer);
  current.scroller?.removeEventListener('scroll', current.fit);
  current.layer.remove();
}

export function drawCinematic(effect, ctx) {
  if (!ctx.stage?.isConnected || ctx.instant || ctx.reduceMotion || ctx.skipping?.() ||
    globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const stage = ctx.stage;
  clearCinematic(stage);
  const scroller = ctx.cinematicScroller;
  const children = effect.id === 'cctv-skip'
    ? [el('i', { class: 'cine-cctv-frame' }), el('span', { class: 'cine-camera', text: 'CCTV' }),
      el('span', { class: 'cine-time' }, el('span', { text: '00:11:04' }), el('span', { text: '00:11:08' }))]
    : [el('i', { class: 'cine-shape' })];
  const layer = el('div', { class: `cine-overlay cine-${effect.id}${scroller ? ' cine-preview' : ''}`,
    'aria-hidden': 'true', 'data-screen-effect': effect.id, vars: { '--cine-duration': `${effect.ms}ms` } }, children);
  const fit = () => {
    if (!scroller) return;
    const view = scroller.getBoundingClientRect();
    const bounds = stage.getBoundingClientRect();
    layer.style.setProperty('--cine-top', `${view.top - bounds.top}px`);
    layer.style.setProperty('--cine-height', `${scroller.clientHeight}px`);
  };
  fit();
  scroller?.addEventListener('scroll', fit, { passive: true });
  stage.append(layer);
  const current = { layer, scroller, fit, timer: setTimeout(() => {
    if (active.get(stage)?.layer === layer) clearCinematic(stage);
  }, effect.ms) };
  active.set(stage, current);
  ctx.playOnce?.();
}

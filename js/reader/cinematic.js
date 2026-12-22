// Visual accents never capture taps or block progress. One active accent per reader.
import { el } from './dom.js';
import { fxColor, fxMs, fxRgba, fxStrength } from '../engine/effect-options.js?v=fxs2';
import { playGl } from './gl/runtime.js?v=fxs2';
import { GL_SCREEN, GL_WITH_CSS, GL_MS } from './gl/fx.js?v=fxs2';

// 작가가 고른 색이 바꾸는 빛의 변수와 투명도 (CCTV는 색 없음)
const TINT = {
  'door-gap': [['--color-cine-gap', 0.98], ['--color-cine-lamp', 0.37]],
  'emergency-sweep': [['--color-cine-alert', 0.42]],
  'lamp-afterglow': [['--color-cine-lamp', 0.5]],
  'film-leak': [['--color-cine-film', 0.45], ['--color-cine-lamp', 0.3]],
  'passing-shadow': [['--color-cine-shadow', 0.89]],
};

const active = new WeakMap();

export function clearCinematic(stage) {
  const current = active.get(stage);
  if (!current) return;
  active.delete(stage);
  clearTimeout(current.timer);
  if (current.fit) current.scroller?.removeEventListener('scroll', current.fit);
  current.layer.remove();
  current.gl?.remove();
}

/** @param {{ color?: string, ms?: number, strength?: number }} [look] 작가가 정한 색·길이·진하기 */
export function drawCinematic(effect, ctx, look = {}) {
  if (!ctx.stage?.isConnected || ctx.instant || ctx.reduceMotion || ctx.skipping?.() ||
    globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const stage = ctx.stage;
  clearCinematic(stage);
  const scroller = ctx.cinematicScroller;
  const ms = fxMs(look.ms) ?? effect.ms;
  const color = fxColor(look.color);
  const strength = Math.min(1, fxStrength(look.strength) ?? 1);
  // three.js로 그릴 수 있으면 그쪽으로 (미리보기 칸에서는 그 칸 안에만)
  const glMs = fxMs(look.ms) ?? GL_MS[effect.id] ?? effect.ms;
  const gl = GL_SCREEN[effect.id] ? playGl(GL_SCREEN[effect.id]({ color }), glMs, scroller, strength) : null;
  if (gl && !GL_WITH_CSS.has(effect.id)) {
    const current = { layer: gl, scroller: null, fit: null, timer: setTimeout(() => {
      if (active.get(stage)?.layer === gl) clearCinematic(stage);
    }, glMs) };
    active.set(stage, current);
    ctx.playOnce?.();
    return;
  }
  const tint = color ? Object.fromEntries((TINT[effect.id] ?? []).map(([name, alpha]) => [name, fxRgba(color, alpha)])) : {};
  const children = effect.id === 'cctv-skip'
    ? [el('i', { class: 'cine-cctv-frame' }), el('span', { class: 'cine-camera', text: 'CCTV' }),
      el('span', { class: 'cine-time' }, el('span', { text: '00:11:04' }), el('span', { text: '00:11:08' }))]
    : [el('i', { class: 'cine-shape' })];
  const layer = el('div', { class: `cine-overlay cine-${effect.id}${scroller ? ' cine-preview' : ''}${strength < 1 ? ' fx-faint' : ''}`,
    'aria-hidden': 'true', 'data-screen-effect': effect.id, vars: { '--cine-duration': `${ms}ms`, ...(strength < 1 ? { '--fx-fade': String(strength) } : {}), ...tint } }, children);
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
  const current = { layer, scroller, fit, gl, timer: setTimeout(() => {
    if (active.get(stage)?.layer === layer) clearCinematic(stage);
  }, ms) };
  active.set(stage, current);
  ctx.playOnce?.();
}

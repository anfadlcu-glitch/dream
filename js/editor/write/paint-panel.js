// @ts-check
/** 게시판·메신저 「색·크기」 조절판: 색 → 크기 순서로 묶고, 미리보기 카드에 바로 입혀요 */
import { el } from '../../reader/dom.js';
import { applyPaint } from '../../reader/block-paint.js?v=pnt1';
import { PAINT_KINDS, PAINT_LABELS, PAINT_LIMITS, cleanPaint, contrast } from '../../engine/block-paint.js?v=pnt1';
import { controlPanel } from './control-panel.js?v=pnt1';

/** 본문 글자는 4.5, 포인트 색은 2보다 낮으면 알려요 */
export function paintWarning(text, bg, accent = null) {
  if (contrast(text, bg) < 4.5) return '글자 색이 배경과 비슷해서 잘 안 읽힐 수 있어요. 더 밝거나 어두운 색을 골라 보세요.';
  if (accent && contrast(accent, bg) < 2) return '포인트 색이 배경과 비슷해서 잘 안 보일 수 있어요.';
  return '';
}

export function paintGroups(type) {
  const keys = PAINT_KINDS[type];
  const pct = (n) => `${Math.round(n * 100)}%`;
  return [
    { title: '색', controls: keys.filter((k) => k !== 'size' && k !== 'round').map((key) => ({ key, type: /** @type {const} */ ('color'), label: PAINT_LABELS[key], inline: true })) },
    { title: '크기·모양', controls: keys.filter((k) => k === 'size' || k === 'round').map((key) => ({
      key, type: /** @type {const} */ ('range'), label: PAINT_LABELS[key], min: PAINT_LIMITS[key][0], max: PAINT_LIMITS[key][1], step: 0.05, base: 1, show: pct,
    })) },
  ];
}

/**
 * @param {string} type 블록 종류
 * @param {{ get: () => Record<string, any>, set: (paint: Record<string, any>) => void, redraw: () => void }} host
 */
export function paintTools(type, { get, set, redraw }) {
  const card = el('div', { class: 'pt-card' });
  const warn = el('p', { class: 'pt-warn', role: 'status', hidden: true });
  let open = false;
  /** @type {HTMLElement | null} */
  let panel = null;
  const rgb = (value) => value.match(/^rgba?\((\d+), (\d+), (\d+)/)?.slice(1).map(Number) ?? null;
  const show = (paint) => {
    applyPaint(card, type, paint);
    card.classList.add(`pt-${type}`);
    // 테마에 따라 기본 색이 다르니, 실제로 그려진 색으로 확인해요
    if (!card.isConnected) return;
    const css = getComputedStyle(card.querySelector('.xx') ?? card);
    const [text, bg] = [rgb(css.color), rgb(css.backgroundColor)];
    warn.textContent = text && bg && cleanPaint(type, paint) ? paintWarning(text, bg, paint.accent) : '';
    warn.hidden = !warn.textContent;
  };
  const build = () => {
    const start = { ...get() };
    const p = controlPanel({ kind: 'paint', groups: paintGroups(type), values: start,
      onInput: (values) => { set(cleanPaint(type, values) ?? {}); show(get()); },
      onCompare: (before) => show(before ? start : get()) });
    return el('section', { class: 'pt-panel', 'aria-label': '색과 크기' }, el('div', { class: 'pt-panel-top' }, p.top, warn), p.node);
  };
  return {
    /** 머리 줄의 「색·크기」 단추 */
    button: (cls) => el('button', { type: 'button', class: `${cls}${open ? ' is-on' : ''}`, text: '색·크기', 'aria-expanded': String(open), onclick: () => { open = !open; if (!open) show(get()); redraw(); } }),
    panel: () => (open ? (panel ??= build()) : null),
    /** 독자가 보는 부분만 감싸는 카드 */
    card(...kids) {
      card.replaceChildren(...kids.flat().filter(Boolean));
      show(get());
      queueMicrotask(() => show(get()));
      return card;
    },
    /** 원문을 고쳐서 값이 바뀌었을 때 */
    reset() { panel = null; },
  };
}

// @ts-check
/** 게시판·메신저 「색·크기」, 알림창·장면 「색·효과」 조절판: 색 → 크기 순서로 묶고, 미리보기 카드에 바로 입혀요 */
import { el } from '../../reader/dom.js';
import { applyPaint } from '../../reader/block-paint.js?v=ppr1';
import { PAINT_KINDS, PAINT_LABELS, PAINT_LIMITS, PAINT_CUT_MS, cleanPaint, contrast } from '../../engine/block-paint.js?v=ppr1';
import { controlPanel } from './control-panel.js?v=pnt1';

/** 본문 글자는 4.5, 포인트 색은 2보다 낮으면 알려요 */
export function paintWarning(text, bg, accent = null) {
  if (contrast(text, bg) < 4.5) return '글자 색이 배경과 비슷해서 잘 안 읽힐 수 있어요. 더 밝거나 어두운 색을 골라 보세요.';
  if (accent && contrast(accent, bg) < 2) return '포인트 색이 배경과 비슷해서 잘 안 보일 수 있어요.';
  return '';
}

/** 알림창·장면의 양식마다 쓰는 항목과 처음 자리. 웹툰 칸은 빛이 없고, 재난 기본 카드는 번쩍이지 않아요 */
const SHAPES = {
  system: { corner: 4, glow: 0 },
  'quest:basic': { corner: 4, glow: 0 },
  'quest:holo': { corner: 0, glow: 1 },
  'quest:cinema': { corner: 0, glow: 0 },
  'quest:comic': { corner: 0, skip: ['glow'] },
  'disaster:basic': { skip: ['flash', 'ms'] },
  'disaster:alarm': { ms: 4800, step: 1200 },
  cut: { ms: PAINT_CUT_MS, step: 100, max: 8000 },
  // 보드가 없으면 칠할 곳이, 팔랑이는 종이가 없으면 흔들 것이 없어요
  'paperboard:none': { skip: ['bg'] }, 'paperboard:still': { skip: ['sway'] }, 'paperboard:none-still': { skip: ['bg', 'sway'] },
  'passport:novisa': { skip: ['visa'] },
};
const pct = (n) => `${Math.round(n * 100)}%`;
const SHOW = { corner: (n) => String(Math.round(n)), ms: (n) => `${(n / 1000).toFixed(1)}초`, tilt: (n) => `${Math.round(n)}도` };
const STEP = { corner: 1, tilt: 1, depth: 0.1, sway: 0.1, glow: 0.1, flash: 0.1 };

export function paintGroups(type, look = '') {
  const shape = SHAPES[look ? `${type}:${look}` : type] ?? {};
  const keys = PAINT_KINDS[type].filter((k) => !shape.skip?.includes(k));
  const range = (key) => ({
    key, type: /** @type {const} */ ('range'), label: PAINT_LABELS[key], min: PAINT_LIMITS[key][0], max: (key === 'ms' && shape.max) || PAINT_LIMITS[key][1],
    step: key === 'ms' ? shape.step : STEP[key] ?? 0.05, base: shape[key] ?? (key === 'alpha' || key === 'tilt' ? 0 : 1), show: SHOW[key] ?? pct,
  });
  const pick = (...want) => want.filter((k) => keys.includes(k)).map(range);
  return [
    { title: '색', controls: keys.filter((k) => !Object.hasOwn(PAINT_LIMITS, k)).map((key) => ({ key, type: /** @type {const} */ ('color'), label: PAINT_LABELS[key], inline: true })) },
    { title: '크기·모양', controls: pick('size', 'round', 'corner', 'alpha', 'zoom', 'tilt') },
    { title: keys.includes('depth') ? '그림자·움직임' : '빛·시간', controls: pick('glow', 'flash', 'ms', 'depth', 'sway') },
  ];
}

/** 알림창·장면은 양식마다 바탕·글자·포인트 색 변수가 달라요 [글자, 바탕, 포인트] */
const TONES = {
  system: ['notice-ink', 'notice-glass', ''],
  'quest:basic': ['notice-ink', 'notice-glass', 'notice-quest-type'],
  'quest:holo': ['qs-holo-ink', 'qn-holo-bg', 'qn-holo-line'],
  'quest:cinema': ['qs-cine-copy', 'qn-cine-bg', 'qn-cine-amber'],
  'quest:comic': ['qn-comic-ink', 'qn-comic-cream', ''],
  'disaster:basic': ['notice-ink', 'notice-glass', 'notice-alert'],
  'disaster:alarm': ['da-ink', 'da-box', ''],
  cut: ['cc-title', 'cc-film', 'cc-amber'],
  passport: ['pp-ink', 'pp-page-2', ''],
};

/** 계산된 색 글 → [r, g, b, 불투명도] */
export function readRgb(value) {
  const plain = String(value).match(/^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/);
  if (plain) return [...plain.slice(1, 4).map(Number), plain[4] === undefined ? 1 : Number(plain[4])];
  const mixed = String(value).match(/^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)$/);
  return mixed ? [...mixed.slice(1, 4).map((n) => Number(n) * 255), mixed[4] === undefined ? 1 : Number(mixed[4])] : null;
}

/** 그려진 블록의 실제 색으로 읽기 쉬운지 확인 (투명하면 뒤의 본문 배경과 섞어서) */
function toneWarning(node, tone, paint) {
  if (!node?.isConnected || !tone) return '';
  const probe = document.createElement('i');
  probe.hidden = true;
  node.append(probe);
  const read = (name) => { probe.style.setProperty('color', `var(--color-${name})`); return readRgb(getComputedStyle(probe).color); };
  const [text, bg, accent, page] = [...tone.map((n) => (n ? read(n) : null)), read('bg')];
  probe.remove();
  if (!text || !bg || !page) return '';
  const solid = bg[3] * (1 - (paint.alpha ?? 0));
  const seen = [0, 1, 2].map((i) => bg[i] * solid + page[i] * (1 - solid));
  const stamp = node.querySelector('.pp-stamp');
  if (stamp) return paintWarning(text.slice(0, 3), seen, readRgb(getComputedStyle(stamp).color)?.slice(0, 3)).replace('포인트 색이 배경', '도장 색이 종이');
  return paintWarning(text.slice(0, 3), seen, accent ? accent.slice(0, 3) : paint.accent ?? null);
}

/**
 * @param {string} type 블록 종류
 * @param {{ get: () => Record<string, any>, set: (paint: Record<string, any>) => void, redraw: () => void,
 *   look?: () => string, nodes?: () => HTMLElement[], stage?: () => HTMLElement | null, onShow?: () => void }} host
 *   nodes를 주면 카드로 감싸지 않고 이미 그려진 블록에 바로 입혀요 (알림창·장면)
 */
export function paintTools(type, { get, set, redraw, look = () => '', nodes, stage, onShow }) {
  const card = el('div', { class: 'pt-card' });
  const warn = el('p', { class: 'pt-warn', role: 'status', hidden: true });
  let open = false;
  /** @type {HTMLElement | null} */
  let panel = null;
  const rgb = (value) => value.match(/^rgba?\((\d+), (\d+), (\d+)/)?.slice(1).map(Number) ?? null;
  const tell = (text) => { warn.textContent = text; warn.hidden = !text; };
  const show = (paint) => {
    if (nodes) {
      const list = nodes();
      const clean = cleanPaint(type, paint);
      for (const node of list) applyPaint(node, type, clean);
      stage?.()?.classList.toggle('has-alpha', Boolean(clean?.alpha));
      if (list[0]?.isConnected) tell(clean ? toneWarning(list[0], TONES[look() ? `${type}:${look()}` : type] ?? TONES[type], clean) : '');
      return;
    }
    applyPaint(card, type, paint);
    card.classList.add(`pt-${type}`);
    // 테마에 따라 기본 색이 다르니, 실제로 그려진 색으로 확인해요
    if (!card.isConnected) return;
    const css = getComputedStyle(card.querySelector('.xx') ?? card);
    const [text, bg] = [rgb(css.color), rgb(css.backgroundColor)];
    tell(text && bg && cleanPaint(type, paint) ? paintWarning(text, bg, paint.accent) : '');
  };
  const build = () => {
    const start = { ...get() };
    const p = controlPanel({ kind: 'paint', groups: paintGroups(type, look()), values: start,
      onInput: (values) => { set(cleanPaint(type, values) ?? {}); show(get()); onShow?.(); },
      onCompare: (before) => { show(before ? start : get()); onShow?.(); } });
    return el('section', { class: 'pt-panel', 'aria-label': '색과 크기' }, el('div', { class: 'pt-panel-top' }, p.top, warn), p.node);
  };
  return {
    /** 머리 줄의 「색·크기」 단추 */
    button: (cls) => el('button', { type: 'button', class: `${cls}${open ? ' is-on' : ''}`, text: nodes ? '색·효과' : '색·크기', 'aria-expanded': String(open), onclick: () => { open = !open; if (!open) show(get()); redraw(); } }),
    panel: () => (open ? (panel ??= build()) : null),
    /** 독자가 보는 부분만 감싸는 카드 */
    card(...kids) {
      card.replaceChildren(...kids.flat().filter(Boolean));
      show(get());
      queueMicrotask(() => show(get()));
      return card;
    },
    /** 블록을 다시 그린 뒤 꾸밈 입히기 (nodes 방식) */
    show() { show(get()); queueMicrotask(() => show(get())); },
    /** 원문을 고쳤거나 양식을 바꿔서 조절판을 새로 만들어야 할 때 */
    reset() { panel = null; },
  };
}

/**
 * 게이지: 숫자 변수(호감도·체력·정신력·위험도…)를 막대나 하트로 보여 줌
 * { type: 'gauge', var: 'haru_love', label?, max?, style: 'heart'|'bar'|'danger' }
 * 최댓값: max → 변수의 max → 100
 */
import { el } from '../dom.js';
import { GAUGE_STYLES } from '../../engine/story.js?v=meteor1';

export function gaugeRatio(value, min, max) {
  if (!(max > min)) return 0;
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

export function drawGauge(block, ctx) {
  const def = ctx.story.variables[block.var];
  if (!def || def.type !== 'number') return;
  const style = GAUGE_STYLES.includes(block.style) ? block.style : 'bar';
  const min = Number.isFinite(def.min) ? def.min : 0;
  const max = block.max ?? (Number.isFinite(def.max) ? def.max : 100);
  const value = Number(ctx.vars[block.var] ?? 0);
  const ratio = gaugeRatio(value, min, max);
  const who = def.character ? ctx.story.characters[def.character] : null;
  const label = block.label ? ctx.text(block.label) : def.label ?? block.var;

  let meter;
  if (style === 'heart') {
    const full = Math.round(ratio * 10) / 2; // 0.5칸 단위, 5칸
    meter = el('span', { class: 'gg-hearts', 'aria-hidden': 'true' },
      Array.from({ length: 5 }, (_, i) => el('span', { class: i + 1 <= full ? 'on' : i + 0.5 === full ? 'half' : '', text: '♥' })));
  } else {
    meter = el('span', { class: 'gg-bar', 'aria-hidden': 'true' }, el('span', { class: 'gg-fill', vars: { '--ratio': ratio.toFixed(3) } }));
  }
  ctx.append(el('section', {
    class: `b-gauge gg-${style}${ctx.instant ? '' : ' enter'}`,
    role: 'meter', 'aria-label': label, 'aria-valuemin': min, 'aria-valuemax': max, 'aria-valuenow': value,
    vars: who ? { '--c': who.color } : undefined,
  },
  el('span', { class: 'gg-label', text: label }),
  meter,
  el('span', { class: 'gg-value', text: `${value} / ${max}` })));
}

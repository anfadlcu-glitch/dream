/**
 * 타임라인: 시간 순서대로 정리한 사건 기록
 * { type: 'timeline', title?, rows: [{ label: '22:47', value: '도윤, 지하로 내려감' }] }
 */
import { el } from '../dom.js';

export function drawTimeline(block, ctx) {
  const rows = (Array.isArray(block.rows) ? block.rows : []).filter((r) => r?.label || r?.value);
  ctx.append(el('section', { class: `b-timeline${ctx.instant ? '' : ' enter'}`, 'aria-label': block.title ? ctx.text(block.title) : '타임라인' },
    block.title ? el('strong', { class: 'tl-title', text: ctx.text(block.title) }) : null,
    el('ol', { class: 'tl-list' }, rows.map((r, i) => el('li', { vars: { '--i': String(i) } },
      el('span', { class: 'tl-time', text: ctx.text(r.label ?? '') }),
      el('span', { class: 'tl-text', text: ctx.text(r.value ?? '') }),
    ))),
  ));
}

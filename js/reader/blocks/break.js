/**
 * 장면 나눔: line(구분선) / dots(· · ·) / time(— 3시간 후 —) / chapter(큰 챕터 제목)
 */
import { el } from '../dom.js';
import { BREAK_STYLES } from '../../engine/story.js?v=meteor1';

export function drawBreak(block, ctx) {
  const style = BREAK_STYLES.includes(block.style) ? block.style : 'line';
  const text = block.text ? ctx.text(block.text) : '';
  if (style === 'chapter') {
    ctx.append(el('header', { class: 'b-break br-chapter' },
      block.label ? el('span', { class: 'br-label', text: ctx.text(block.label) }) : null,
      el('h2', { class: 'br-title', text: text || '새로운 장' }),
    ));
    return;
  }
  ctx.append(el('div', { class: `b-break br-${style}`, role: 'separator' },
    style === 'dots' ? el('span', { text: '· · ·' }) : null,
    style === 'time' || (style === 'line' && text) ? el('span', { class: 'br-text', text: text || '시간이 흘렀다' }) : null,
  ));
}

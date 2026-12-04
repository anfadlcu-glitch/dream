// 시스템창: 상태창(status) / 알림(alert) / 퀘스트(quest) / 경고(warning)
import { el } from '../dom.js';
import { SYSTEM_STYLES } from '../../engine/story.js';

const DEFAULT_TITLES = { status: '상태창', alert: '알림', quest: '퀘스트', warning: '경고' };
const ICONS = { status: '▣', alert: '🔔', quest: '❖', warning: '⚠' };

export function drawSystem(block, ctx) {
  const style = SYSTEM_STYLES.includes(block.style) ? block.style : 'status';
  ctx.append(
    el('section', { class: `b-system sys-${style}${ctx.instant ? '' : ' enter'}`, role: style === 'warning' ? 'alert' : null },
      el('header', { class: 's-title' },
        el('span', { class: 's-icon', 'aria-hidden': 'true', text: ICONS[style] }),
        ctx.text(block.title ?? DEFAULT_TITLES[style]),
      ),
      el('p', { class: 's-text', text: ctx.text(block.text) }),
    ),
  );
}

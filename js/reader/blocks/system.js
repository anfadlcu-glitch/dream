// 시스템창: 상태창(status) / 알림(alert) / 퀘스트(quest) / 경고(warning)
import { el } from '../dom.js';
import { SYSTEM_STYLES, SYSTEM_SKINS, SYSTEM_TINTS } from '../../engine/story.js';

const DEFAULT_TITLES = { status: '상태창', alert: '알림', quest: '퀘스트', warning: '경고' };
const ICONS = { status: '▣', alert: '🔔', quest: '❖', warning: '⚠' };

function toggle(event) {
  const button = event.currentTarget;
  const closed = button.closest('.b-system').classList.toggle('closed');
  button.setAttribute('aria-expanded', String(!closed));
  button.setAttribute('aria-label', closed ? '시스템창 펼치기' : '시스템창 접기');
}

export function drawSystem(block, ctx) {
  const style = SYSTEM_STYLES.includes(block.style) ? block.style : 'status';
  const skin = SYSTEM_SKINS.includes(block.skin) ? block.skin : 'glass';
  const tint = SYSTEM_TINTS.includes(block.tint) ? ` tinted sys-tint-${block.tint}` : '';
  const box = el('section', { class: `b-system sys-${style} skin-${skin}${tint}${ctx.instant ? '' : ' enter'}`, role: style === 'warning' ? 'alert' : null },
    el('div', { class: 's-bar' },
      el('span', { class: 's-label', 'aria-hidden': 'true', text: 'SYSTEM' }),
      // ✕: 이 창만 작게 접어요 (이야기 진행에는 영향 없음). 다시 누르면 펼침
      el('button', { class: 's-close', type: 'button', 'aria-label': '시스템창 접기', 'aria-expanded': 'true', text: '✕', onclick: toggle }),
    ),
    el('header', { class: 's-title' },
      el('span', { class: 's-icon', 'aria-hidden': 'true', text: ICONS[style] }),
      ctx.text(block.title ?? DEFAULT_TITLES[style]),
    ),
    el('p', { class: 's-text', text: ctx.text(block.text) }),
  );
  ctx.append(box);
  // 시스템창은 화면 한가운데에 뜨도록 스크롤 (불러오기로 다시 그릴 때는 그대로)
  if (!ctx.instant) box.scrollIntoView?.({ block: 'center', behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
}
